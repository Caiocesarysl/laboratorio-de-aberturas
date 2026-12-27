// Seção de Ajustes que liga a sincronização entre aparelhos.
import { esc } from '../notacao.js';
import * as s from '../sincronia.js';

const quando = t => { const d = new Date(t), h = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === new Date().toDateString() ? `hoje às ${h}` : `em ${d.toLocaleDateString('pt-BR')} às ${h}`; };

export function secaoSincronizar(el, { copiar, aoMudar }) {
  let ocupado = false, mostra = false, digita = false;
  const aviso = (t, erro) => { const p = el.querySelector('.recado'); p.textContent = t; p.classList.toggle('erro-texto', !!erro); };
  function desenhar(recado = '', erro = false) {
    const e = s.estado();
    el.innerHTML = `<h3>Sincronizar os aparelhos</h3>${s.ativa() ? `
      <p class="situacao-sinc">${e.ult ? `Sincronizado ${quando(e.ult)}.` : 'Ainda não sincronizado.'}</p>
      ${mostra ? `<p class="codigo-sinc" translate="no">${s.emGrupos(e.codigo)}</p><p class="fraco">Digite este código no outro aparelho, em Ajustes, Já tenho um código. Ele vale como senha: quem o tiver lê e altera seu progresso. Guarde uma cópia; sem ele e sem os aparelhos, o progresso da internet não pode ser recuperado.</p>` : ''}
      <div class="acoes"><button class="bt" data-s="mostrar" aria-expanded="${mostra}">${mostra ? 'Esconder o código' : 'Mostrar o código'}</button>${mostra ? '<button class="bt" data-s="copiar">Copiar</button>' : ''}<button class="bt" data-s="agora">Sincronizar agora</button></div>
      <details><summary>Trocar o código, desligar ou apagar</summary><div class="acoes"><button class="bt" data-s="trocar">Trocar o código</button><button class="bt" data-s="desligar">Desligar neste aparelho</button><button class="bt" data-s="apagar">Apagar a cópia da internet</button></div></details>` : `
      <p class="fraco">Progresso, repertório, suas linhas e anotações passam sozinhos de um aparelho para o outro, sem cadastro. Tudo sai daqui criptografado, e só quem tem o código consegue ler. As partidas do Meu Jogo não vão.</p>
      <div class="acoes"><button class="bt" data-s="ativar">Ativar a sincronização</button><button class="bt" data-s="tenho" aria-expanded="${digita}">Já tenho um código</button></div>
      ${digita ? '<form class="entrar-sinc"><label>Código do outro aparelho <input name="codigo" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"></label><button class="bt forte">Juntar os aparelhos</button></form>' : ''}`}
      <p class="recado" role="status"></p>`;
    aviso(recado || e.erro || '', recado ? erro : !!e.erro);
  }
  async function fazer(espera, f) {
    if (ocupado) return; ocupado = true; aviso(espera); el.querySelectorAll('button').forEach(b => { b.disabled = true; });
    try { const r = await f(); ocupado = false; desenhar(r); } catch (x) { ocupado = false; const c = el.querySelector('[name=codigo]')?.value; desenhar(x.message, true); if (c) el.querySelector('[name=codigo]').value = c; }
  }
  el.onsubmit = e => {
    e.preventDefault(); const c = e.target.codigo.value;
    fazer('Buscando o progresso do outro aparelho…', async () => { await s.entrar(c); digita = false; aoMudar(true); return 'Pronto: os dois aparelhos agora têm o mesmo progresso.'; });
  };
  el.onclick = async e => {
    const f = e.target.closest('[data-s]')?.dataset.s; if (!f || ocupado) return;
    if (f === 'ativar') fazer('Criptografando e enviando…', async () => { await s.ativar(); mostra = true; return 'Sincronização ligada.'; });
    else if (f === 'tenho') { digita = !digita; desenhar(); el.querySelector('[name=codigo]')?.focus(); }
    else if (f === 'mostrar') { mostra = !mostra; desenhar(); el.querySelector('[data-s=mostrar]').focus(); }
    else if (f === 'copiar') aviso(await copiar(s.emGrupos(s.estado().codigo)) ? 'Código copiado.' : 'Não foi possível copiar. Selecione o código acima.');
    else if (f === 'agora') fazer('Sincronizando…', async () => { if (!await s.sincronizar()) throw new Error(s.estado().erro || 'Não foi possível sincronizar.'); return 'Tudo em dia.'; });
    else if (f === 'desligar') { s.desligar(); mostra = false; desenhar('Desligada neste aparelho. A cópia da internet e os outros aparelhos continuam como estão.'); }
    else if (f === 'trocar') { if (confirm('Trocar o código? Os outros aparelhos param de sincronizar até você digitar o código novo neles.')) fazer('Trocando o código…', async () => { const ok = await s.trocarCodigo(); mostra = true; return ok ? 'Código trocado. Digite o novo nos outros aparelhos.' : 'Código trocado, mas a cópia antiga não pôde ser apagada da internet agora.'; }); }
    else if (f === 'apagar' && confirm('Apagar a cópia da internet? O progresso guardado em cada aparelho continua, mas eles deixam de sincronizar. Isto não pode ser desfeito.')) fazer('Apagando…', async () => { await s.apagarCopia(); mostra = false; return 'Cópia da internet apagada. O progresso deste aparelho continua aqui.'; });
  };
  const mudou = () => { if (!ocupado && !digita) desenhar(); }; addEventListener('sincronia', mudou);
  desenhar(); return () => removeEventListener('sincronia', mudou);
}

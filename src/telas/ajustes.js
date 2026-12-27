// Ajustes do app: som, notação, cores do tabuleiro, treino, progresso em outro aparelho e atalhos do teclado.
import { prefs, salvarPref, gerarCodigo, lerCodigo } from '../progresso.js';
import { tocar, volume } from '../som.js';
import { esc } from '../notacao.js';
import { disponivel } from '../sincronia.js';
import { secaoSincronizar } from './sincronizar.js';

export const TEMAS = [['verde', 'Verde'], ['madeira', 'Madeira'], ['azul', 'Azul'], ['grafite', 'Grafite']];
export const aplicarTema = () => { document.documentElement.dataset.tabuleiro = prefs.tema; };

// Copia um texto; onde o navegador bloqueia a área de transferência, usa o jeito antigo (selecionar e copiar).
export async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); return true; } catch { /* tenta o outro jeito */ }
  const t = document.createElement('textarea'); t.value = texto; t.style.cssText = 'position:fixed;top:0;opacity:0';
  (document.querySelector('dialog[open]') || document.body).append(t); t.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* sem permissão */ } t.remove(); return ok;
}

export function abrirAjustes({ aoMudar }) {
  const d = document.createElement('dialog'); d.className = 'ajustes'; d.setAttribute('aria-labelledby', 'titulo-ajustes');
  d.innerHTML = `<header><h2 id="titulo-ajustes">Ajustes</h2><button class="fechar" data-fechar aria-label="Fechar">×</button></header>
    <section><h3>Tabuleiro</h3><div class="temas" role="radiogroup" aria-label="Cores do tabuleiro">${TEMAS.map(([k, n]) => `<label data-tabuleiro="${k}"><input type="radio" name="tema" value="${k}" ${prefs.tema === k ? 'checked' : ''}><span class="amostra"><i class="p-wN"></i></span>${n}</label>`).join('')}</div>
      <label class="linha">Notação dos lances <select name="notacao"><option value="pt">Cf3 (português)</option><option value="en">Nf3 (inglês)</option><option value="fig">♞f3 (figuras)</option></select></label>
      <label class="linha chave"><input type="checkbox" name="som" ${prefs.som !== false ? 'checked' : ''}> Som das jogadas</label>
      <label class="linha volume">Volume <input type="range" name="volume" min="10" max="100" step="5" value="${Math.round(volume() * 100)}" ${prefs.som === false ? 'disabled' : ''}></label>
      <label class="linha chave"><input type="checkbox" name="rapido" ${prefs.rapido ? 'checked' : ''}> No treino, avançar sozinho depois do lance certo</label>
      <label class="linha chave"><input type="checkbox" name="buscar" ${prefs.buscar !== false ? 'checked' : ''}> Ao abrir, buscar minhas partidas novas no Lichess ou no Chess.com</label></section>
    ${disponivel ? '<section class="sincronizar"></section>' : ''}
    <section class="manual"><h3>${disponivel ? 'Levar o progresso sem internet' : 'Progresso em outro aparelho'}</h3>
      <p class="fraco">O progresso, o repertório e as anotações ficam guardados em cada aparelho. Para levar daqui para outro, copie o código e cole lá. Os dois lados são somados: nada do que você treinou se perde.</p>
      <div class="acoes"><button class="bt" data-gerar>Copiar meu código</button><button class="bt" data-colar aria-expanded="false">Colar um código</button></div>
      <textarea class="codigo" rows="4" spellcheck="false" aria-label="Código de progresso" hidden></textarea>
      <div class="acoes"><button class="bt forte" data-juntar hidden>Juntar ao progresso daqui</button></div><p class="recado" role="status"></p></section>
    <section class="atalhos"><h3>Atalhos do teclado</h3><dl><dt>← →</dt><dd>lance anterior e próximo</dd><dt>Espaço</dt><dd>assistir aos lances ou pausar</dd><dt>F</dt><dd>virar o tabuleiro</dd><dt>T</dt><dd>tela cheia (Esc também sai)</dd><dt>A</dt><dd>ligar a análise do Stockfish</dd><dt>/</dt><dd>ir para a busca</dd><dt>Botão direito</dt><dd>marcar casas e desenhar setas</dd></dl></section>`;
  const q = s => d.querySelector(s), campo = q('.codigo'), aviso = q('.manual .recado'), juntar = q('[data-juntar]'), colar = q('[data-colar]');
  q('[name=notacao]').value = prefs.notacao;
  d.onchange = e => {
    const x = e.target;
    if (x.name === 'tema') { salvarPref('tema', x.value); aplicarTema(); }
    else if (x.name === 'notacao') { salvarPref('notacao', x.value); aoMudar(true); }
    else if (x.name === 'som') { salvarPref('som', x.checked); q('[name=volume]').disabled = !x.checked; aoMudar(false); if (x.checked) tocar('lance'); }
    else if (x.name === 'volume') { salvarPref('volume', x.value / 100); tocar('lance'); }
    else if (x.name === 'buscar') salvarPref('buscar', x.checked);
    else if (x.name === 'rapido') salvarPref('rapido', x.checked);
  };
  d.onclick = async e => {
    if (e.target === d || e.target.closest('[data-fechar]')) return d.close();
    if (e.target.closest('[data-gerar]')) {
      const c = await gerarCodigo(), ok = await copiar(c);
      campo.hidden = false; campo.readOnly = true; campo.value = c; juntar.hidden = true; colar.setAttribute('aria-expanded', 'false');
      aviso.textContent = ok ? 'Código copiado. No outro aparelho, abra Ajustes e escolha "Colar um código".' : 'Selecione o código acima e copie.'; if (!ok) campo.select();
    } else if (e.target.closest('[data-colar]')) {
      campo.hidden = juntar.hidden = false; campo.readOnly = false; campo.value = ''; campo.placeholder = 'Cole aqui o código que começa com LAB1:'; colar.setAttribute('aria-expanded', 'true'); aviso.textContent = ''; campo.focus();
    } else if (e.target.closest('[data-juntar]')) {
      try { const r = await lerCodigo(campo.value); campo.hidden = juntar.hidden = true; aviso.textContent = r.novos ? `Pronto: ${r.novos} ${r.novos === 1 ? 'item atualizado' : 'itens atualizados'} neste aparelho.` : 'Este aparelho já estava em dia com esse código.'; aoMudar(true); }
      catch (x) { aviso.innerHTML = `<span class="erro-texto">${esc(x.message)}</span>`; }
    }
  };
  const largar = disponivel ? secaoSincronizar(q('.sincronizar'), { copiar, aoMudar }) : null;
  d.onclose = () => { largar?.(); d.remove(); };
  document.body.append(d); d.showModal();
}

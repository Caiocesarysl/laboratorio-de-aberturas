// Janela que guarda no repertório a linha aberta no laboratório.
import { salvar, nomeDaPosicao } from '../minhas.js';
import { lance, numero, esc } from '../notacao.js';

// h: posições da linha, com a inicial; i: onde está o tabuleiro; lado: a cor sugerida.
export function salvarLinha({ h, i, lado, aoSalvar }) {
  const total = h.length - 1, meio = i > 0 && i < total, d = document.createElement('dialog'); d.className = 'ajustes salvar-linha'; d.setAttribute('aria-labelledby', 'titulo-salvar');
  d.innerHTML = `<form><header><h2 id="titulo-salvar">Salvar no repertório</h2><button type="button" class="fechar" data-fechar aria-label="Fechar">×</button></header>
    <section><p class="lances-salvar"></p>
      ${meio ? `<label class="linha">Até onde <select name="ate"><option value="${i}">Até a posição do tabuleiro</option><option value="${total}">A linha inteira</option></select></label>` : ''}
      <label class="linha">Você joga de <select name="lado"><option value="w">Brancas</option><option value="b">Negras</option></select></label>
      <label class="nome-linha">Nome da linha <input name="nome" maxlength="120" autocomplete="off"></label>
      <p class="recado erro-texto" role="alert"></p>
      <div class="acoes"><button class="bt forte">Salvar</button><button type="button" class="bt" data-fechar>Cancelar</button></div></section></form>`;
  const f = d.querySelector('form'), aviso = d.querySelector('.recado'); f.lado.value = lado; let editado = false;
  const ate = () => meio ? +f.ate.value : total;
  const pintar = () => {
    const n = ate(), sans = h.slice(1, n + 1).map(x => x.san); aviso.textContent = '';
    d.querySelector('.lances-salvar').textContent = sans.map((s, k) => `${k % 2 ? '' : `${numero(k)} `}${lance(s)}`).join(' ');
    if (!editado) f.nome.value = nomeDaPosicao(h.slice(0, n + 1).map(x => x.fen)) || 'Minha linha';
  };
  f.nome.oninput = () => { editado = true; }; f.onchange = e => { if (e.target !== f.nome) pintar(); };
  f.onsubmit = e => {
    e.preventDefault(); const n = ate(), l = f.lado.value;
    if (((n - 1) % 2 === 0) !== (l === 'w')) { aviso.textContent = `A linha precisa terminar com um lance seu, de ${l === 'w' ? 'Brancas' : 'Negras'}. Jogue a sua resposta no tabuleiro e salve de novo.`; return; }
    const r = salvar([{ nome: f.nome.value.trim() || 'Minha linha', lado: l, sans: h.slice(1, n + 1).map(x => x.san), renomear: true }]);
    if (!r.gravou) { aviso.textContent = 'Não há espaço neste navegador para guardar a linha.'; return; }
    if (r.semEspaco) { aviso.textContent = 'Seu repertório chegou ao limite de linhas próprias. Apague alguma antes.'; return; }
    d.close(); aoSalvar(`${r.novas ? r.substituidas ? 'Linha salva no lugar da versão mais curta.' : 'Linha salva.' : 'Essa linha já estava no seu repertório.'} <a href="#/repertorio">Ver meu repertório</a>`);
  };
  d.onclick = e => { if (e.target === d || e.target.closest('[data-fechar]')) d.close(); };
  d.onclose = () => d.remove(); document.body.append(d); pintar(); d.showModal();
}

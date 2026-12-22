// Anotações: um texto seu em qualquer posição. O mesmo bloco aparece nas aulas, nas partidas e no laboratório.
import { hashPos } from '../hash.mjs';
import { anotacao, anotar } from '../progresso.js';
import { esc } from '../notacao.js';

const dentro = h => { const t = anotacao(h); return t ? `<h3 class="sub">Sua anotação</h3><p class="texto-nota">${esc(t)}</p><button class="link" data-anotar>Editar</button>` : '<button class="link" data-anotar>Anotar esta posição</button>'; };
export const blocoNota = fen => { const h = hashPos(fen); return `<section class="anotacao" data-h="${h}">${dentro(h)}</section>`; };
export const suaNota = fen => { const t = anotacao(hashPos(fen)); return t ? `<span class="texto-nota curta">${esc(t)}</span>` : ''; };

// caminho: função que devolve o endereço da posição atual no laboratório. O texto é guardado enquanto você escreve.
export function ligarNotas(painel, caminho) {
  painel.addEventListener('click', e => {
    const s = e.target.closest('.anotacao'); if (!s) return; const h = s.dataset.h;
    if (e.target.closest('[data-anotar]')) {
      s.dataset.c = caminho();
      s.innerHTML = '<label class="sub" for="campo-nota">Sua anotação</label><textarea id="campo-nota" rows="4" maxlength="2000" placeholder="O que você quer lembrar aqui?"></textarea><button class="bt" data-pronto>Pronto</button>';
      const t = s.querySelector('textarea'); t.value = anotacao(h); t.focus();
    } else if (e.target.closest('[data-pronto]')) { s.innerHTML = dentro(h); s.querySelector('button').focus({ preventScroll: true }); }
  });
  painel.addEventListener('input', e => { const s = e.target.id === 'campo-nota' && e.target.closest('.anotacao'); if (s) anotar(s.dataset.h, e.target.value, s.dataset.c); });
}

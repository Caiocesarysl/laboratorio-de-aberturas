// Caixa de busca usada em todas as telas: lupa, botão de limpar, Esc para limpar e "/" para ir direto a ela.
import { esc, limpo } from './notacao.js';

export const caixa = ({ dica, rotulo, valor = '', nome = 'busca' }) => `<div class="busca"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.500" cy="10.500" r="6"/><path d="M15 15l5.500 5.500"/></svg>
  <input type="search" name="${nome}" placeholder="${dica}" aria-label="${rotulo}" value="${esc(valor)}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">
  <kbd aria-hidden="true">/</kbd><button type="button" data-limpar aria-label="Limpar a busca" title="Limpar (Esc)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></button></div>`;

export const termos = s => limpo(s).split(/\s+/).filter(Boolean);
export const combina = (alvo, ts) => ts.every(t => alvo.includes(t));

// Destaca no nome o que foi digitado, mesmo sem acento ou maiúscula. Recebe texto puro e devolve HTML.
export function realcar(s, ts) {
  const letras = [...s], sem = letras.map(c => limpo(c)[0] ?? ' ').join(''), on = new Array(letras.length).fill(false);
  for (const t of ts) for (let i = sem.indexOf(t); i >= 0; i = sem.indexOf(t, i + 1)) on.fill(true, i, i + t.length);
  let h = ''; letras.forEach((c, i) => { h += `${on[i] && !on[i - 1] ? '<mark>' : ''}${esc(c)}${on[i] && !on[i + 1] ? '</mark>' : ''}`; });
  return h;
}

// O botão de limpar avisa a tela pelo mesmo evento de quem digita.
document.addEventListener('click', e => {
  const b = e.target.closest?.('.busca [data-limpar]'); if (!b) return;
  const c = b.parentElement.querySelector('input'); c.value = ''; c.dispatchEvent(new Event('input', { bubbles: true })); c.focus();
});
document.addEventListener('keydown', e => {
  const campo = e.target.closest?.('.busca input');
  if (campo) {
    if (e.key === 'Escape') { if (campo.value) { e.preventDefault(); campo.value = ''; campo.dispatchEvent(new Event('input', { bubbles: true })); } else campo.blur(); }
    else if (e.key === 'Enter' && matchMedia('(pointer:coarse)').matches) campo.blur();   // guarda o teclado do celular e mostra o resultado
    return;
  }
  if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || document.querySelector('dialog[open]')) return;
  const c = [...document.querySelectorAll('.busca input')].find(x => x.offsetParent); if (c) { e.preventDefault(); c.focus(); c.select(); }
});

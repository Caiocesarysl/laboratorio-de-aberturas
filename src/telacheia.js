// Tabuleiro em tela cheia. Onde o navegador deixa, a janela inteira some em volta; no iPhone e no app Android,
// que não oferecem isso, o tabuleiro ocupa toda a página do mesmo jeito.
const raiz = document.documentElement;
const nativo = () => document.fullscreenElement || document.webkitFullscreenElement;
let usouNativo = false, acordado = null;
export const emTelaCheia = () => raiz.classList.contains('cheia');

function pintar() {
  const on = emTelaCheia();
  document.querySelectorAll('[data-cheia]').forEach(b => { const n = on ? 'Sair da tela cheia' : 'Tela cheia'; b.setAttribute('aria-label', n); b.title = `${n} (${on ? 'Esc' : 'T'})`; });
}
function mudar(on) {
  raiz.classList.toggle('cheia', on); pintar();
  // Estudar uma posição com calma não deve apagar a tela do celular.
  if (on) navigator.wakeLock?.request('screen').then(w => { if (emTelaCheia()) acordado = w; else w.release(); }).catch(() => {});
  else { acordado?.release(); acordado = null; }
}
export async function entrar() {
  mudar(true); usouNativo = false;
  const pedir = raiz.requestFullscreen || raiz.webkitRequestFullscreen; if (!pedir) return;
  try { await pedir.call(raiz, { navigationUI: 'hide' }); usouNativo = !!nativo(); if (!emTelaCheia()) sair(); } catch { /* fica só na página */ }
}
export function sair() {
  if (emTelaCheia()) mudar(false);
  if (nativo()) (document.exitFullscreen || document.webkitExitFullscreen).call(document)?.catch?.(() => {});
}
export const alternar = () => emTelaCheia() ? sair() : entrar();
// Trocar de linha continua em tela cheia; ir para uma tela sem tabuleiro sai dela.
export const conferir = () => { if (emTelaCheia() && !document.querySelector('.mesa')) sair(); else pintar(); };

for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, () => { if (nativo()) usouNativo = true; else if (usouNativo) { usouNativo = false; sair(); } });
addEventListener('keydown', e => { if (e.key === 'Escape' && emTelaCheia() && !document.querySelector('dialog[open]')) sair(); });

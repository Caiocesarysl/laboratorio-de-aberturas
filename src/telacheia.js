// Tabuleiro em tela cheia. Onde o navegador deixa, a janela inteira some em volta; no iPhone, que não oferece isso,
// o tabuleiro ocupa toda a página do mesmo jeito. No app Android, o próprio app esconde as barras do sistema.
const raiz = document.documentElement, app = window.AppAndroid;
const nativo = () => document.fullscreenElement || document.webkitFullscreenElement;
let usouNativo = false, acordado = null;
export const emTelaCheia = () => raiz.classList.contains('cheia');

function pintar() {
  const on = emTelaCheia();
  document.querySelectorAll('[data-cheia]').forEach(b => { const n = on ? 'Sair da tela cheia' : 'Tela cheia'; b.setAttribute('aria-label', n); b.title = `${n} (${on ? 'Esc' : 'T'})`; });
}
function mudar(on) {
  raiz.classList.toggle('cheia', on); pintar(); app?.telaCheia(on);
  // Estudar uma posição com calma não deve apagar a tela do celular.
  if (on) navigator.wakeLock?.request('screen').then(w => { if (emTelaCheia()) acordado = w; else w.release(); }).catch(() => {});
  else { acordado?.release(); acordado = null; }
}
export async function entrar() {
  mudar(true); usouNativo = false; if (app) return;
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
// Botão voltar do Android: sai da tela cheia antes de voltar de página. Ao recarregar, as barras voltam.
addEventListener('voltar-do-app', sair); app?.telaCheia(false);
// Em tela cheia o app usa também a faixa da câmera; isto faz o CSS receber o tamanho dela (safe-area-inset).
if (app) document.querySelector('meta[name=viewport]').content += ',viewport-fit=cover';

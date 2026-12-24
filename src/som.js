// Sons das jogadas: gravações reais de madeira (dados/sons, domínio público) com notas de marimba para os avisos.
// Tudo passa por uma saída só: reverberação curta de sala, volume e um compressor, que evita estouro quando os sons se somam.
import peca from '../dados/sons/peca.wav';
import captura from '../dados/sons/captura.wav';
import estalo from '../dados/sons/estalo.wav';
import erro from '../dados/sons/erro.wav';
import { prefs } from './progresso.js';

const ARQUIVOS = { peca, captura, estalo, erro };
export const volume = () => prefs.volume ?? .7;
let ctx = null, saida, sala, ultimo = -1e3;
const sons = {};

// WAV mono de 16 bits: lido aqui mesmo, sem esperar o decodificador do navegador.
function lerWav(b64) {
  const s = atob(b64), v = new DataView(Uint8Array.from(s, c => c.charCodeAt(0)).buffer), n = (v.byteLength - 44) >> 1;
  const b = ctx.createBuffer(1, n, v.getUint32(24, true)), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = v.getInt16(44 + i * 2, true) / 32768;
  return b;
}
// Resposta de uma sala pequena: ruído que some em um terço de segundo, com os agudos sumindo antes.
function respostaDaSala() {
  const n = Math.round(ctx.sampleRate * .34), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c); let y = 0;
    for (let i = 0; i < n; i++) { const t = i / n; y += (Math.random() * 2 - 1 - y) * (.5 - .42 * t); d[i] = y * (1 - t) ** 4; }
  }
  return b;
}
function preparar(c) {
  ctx = c;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 5; comp.attack.value = .002; comp.release.value = .12;
  saida = ctx.createGain(); saida.connect(comp).connect(ctx.destination);
  sala = ctx.createConvolver(); sala.buffer = respostaDaSala();
  const g = ctx.createGain(); g.gain.value = .3; sala.connect(g).connect(saida);
  for (const k in ARQUIVOS) sons[k] = lerWav(ARQUIVOS[k]);
}
function audio() {
  if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; preparar(new A()); }
  if (ctx.state !== 'running') ctx.resume();
  return ctx;
}
// Celulares só liberam o áudio depois de um toque: o primeiro toque na tela já deixa tudo pronto.
addEventListener('pointerdown', () => { if (prefs.som !== false) audio(); }, { once: true, capture: true });

const ligar = no => { no.connect(saida); no.connect(sala); };
// Nenhum toque sai igual ao outro: tom e força variam um pouco, como na mão de quem joga.
function toque(t, nome, forca = .8, tom = 1) {
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = sons[nome];
  s.playbackRate.value = tom * (.965 + Math.random() * .07); g.gain.value = forca * (.9 + Math.random() * .1);
  s.connect(g); ligar(g); s.start(t);
}
// Lâmina de marimba: a nota e os dois harmônicos que dão o timbre de madeira, cada um sumindo no seu tempo.
function marimba(t, freq, forca = .2, dur = .7) {
  for (const [vezes, parte, resto] of [[1, 1, 1], [3.93, .22, .35], [9.5, .06, .12]]) {
    const o = ctx.createOscillator(), g = ctx.createGain(), fim = t + dur * resto; o.frequency.value = freq * vezes;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(forca * parte, t + .004); g.gain.exponentialRampToValueAtTime(.0001, fim);
    o.connect(g); ligar(g); o.start(t); o.stop(fim + .02);
  }
}
const pousar = (t, forca = .8, tom = 1) => { toque(t, 'peca', forca, tom); toque(t, 'estalo', forca * .22, tom); };

const SONS = {
  lance: t => pousar(t),
  captura: t => { toque(t, 'captura', .85); toque(t, 'estalo', .3, 1.15); pousar(t + .055, .5, .92); },
  roque: t => { pousar(t, .7, 1.05); pousar(t + .13, .8, .94); },
  xeque: t => { pousar(t, .85); marimba(t + .03, 880, .16, .6); },
  promocao: t => { pousar(t); marimba(t + .05, 587.33, .15, .5); marimba(t + .14, 880, .16, .8); },
  certo: t => { marimba(t, 659.26, .13, .5); marimba(t + .1, 987.77, .14, .9); },
  fim: t => { pousar(t, .85); [392, 523.25, 659.26, 783.99].forEach((f, i) => marimba(t + .12 + i * .085, f, .14, 1.2)); },
  erro: t => toque(t, 'erro', .55, .9),
};

export function tocar(tipo) {
  if (prefs.som === false || document.hidden || !SONS[tipo]) return;
  const a = audio(), agora = performance.now(); if (!a || agora - ultimo < 45) return;   // segurar a seta não vira metralhadora
  ultimo = agora; saida.gain.value = volume() ** 1.6 * 1.5;
  SONS[tipo](a.currentTime + .005);
}

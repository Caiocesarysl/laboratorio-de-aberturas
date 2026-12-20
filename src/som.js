// Sons das jogadas, sintetizados na hora com a Web Audio API (nenhum arquivo de áudio):
// um "toc" de madeira para o lance, estalo mais seco na captura, dois toques no roque,
// sininho no xeque, subida na promoção e acorde no fim da partida.
import { prefs } from './progresso.js';

let ctx = null, ruido = null;
function audio() {
  if (!ctx) {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return null;
    ctx = new A();
    // Meio segundo de ruído branco, reaproveitado em todos os toques.
    ruido = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
    const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
// Celulares só liberam o áudio depois de um toque: o primeiro toque na tela já deixa tudo pronto.
addEventListener('pointerdown', () => { if (prefs.som !== false) audio(); }, { once: true, capture: true });

// Toque de madeira: estalo de ruído filtrado + corpo grave curto.
function toc(t, { freq = 1900, corpo = 190, volume = .55, dur = .07 } = {}) {
  const r = ctx.createBufferSource(); r.buffer = ruido;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.3;
  const g = ctx.createGain(); g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  r.connect(f).connect(g).connect(ctx.destination); r.start(t); r.stop(t + dur + .02);
  const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(corpo, t); o.frequency.exponentialRampToValueAtTime(corpo * .6, t + .09);
  const g2 = ctx.createGain(); g2.gain.setValueAtTime(volume * .9, t); g2.gain.exponentialRampToValueAtTime(.001, t + .1);
  o.connect(g2).connect(ctx.destination); o.start(t); o.stop(t + .12);
}
function nota(t, freq, dur = .25, volume = .18, tipo = 'sine') {
  const o = ctx.createOscillator(); o.type = tipo; o.frequency.value = freq;
  const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(volume, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + .02);
}

const SONS = {
  lance: t => toc(t),
  captura: t => { toc(t, { freq: 2600, corpo: 150, volume: .75, dur: .09 }); toc(t + .035, { freq: 3200, corpo: 120, volume: .35, dur: .05 }); },
  roque: t => { toc(t); toc(t + .11, { freq: 1700, corpo: 170 }); },
  xeque: t => { toc(t, { volume: .6 }); nota(t + .02, 1320, .22, .12, 'triangle'); },
  promocao: t => { toc(t); nota(t + .03, 660, .12, .12, 'triangle'); nota(t + .1, 990, .2, .12, 'triangle'); },
  fim: t => { toc(t, { volume: .6 }); [523, 659, 784].forEach((f, i) => nota(t + .05 + i * .06, f, .6, .1, 'triangle')); },
  erro: t => { nota(t, 220, .12, .12, 'square'); nota(t + .1, 175, .16, .1, 'square'); },
};

export function tocar(tipo) {
  if (prefs.som === false || document.hidden || !SONS[tipo]) return;
  const a = audio(); if (!a) return;
  SONS[tipo](a.currentTime + .005);
}

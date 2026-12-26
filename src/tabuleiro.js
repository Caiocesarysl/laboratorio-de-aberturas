import { Chess } from 'chess.js';
import { tocar } from './som.js';
// Qual som combina com o lance que levou a esta posição (comparando com as peças que estavam no tabuleiro).
function somDoLance(pecas, fen, de, para) {
  const j = new Chess(fen), nova = j.get(para), velha = pecas.get(de)?.dataset.p, alvo = pecas.get(para)?.dataset.p;
  if (j.isGameOver()) return 'fim';
  if (j.inCheck()) return 'xeque';
  if (velha?.[1] === 'P' && nova && nova.type !== 'p') return 'promocao';
  if (alvo && nova && alvo[0] !== nova.color) return 'captura';
  if (nova?.type === 'p' && de[0] !== para[0]) return 'captura'; // en passant
  if (nova?.type === 'k' && Math.abs(de.charCodeAt(0) - para.charCodeAt(0)) === 2) return 'roque';
  return 'lance';
}
const COL = 'abcdefgh';
const FINA = [.1, .16, .28];
// Tamanho das setas: [grossura, meia largura da ponta, comprimento da ponta]. As do motor são finas e iguais: o que muda entre elas é a intensidade (no estilo.css).
const SETA = { '': [.2, .25, .36], motor1: FINA, motor2: FINA, motor3: FINA };
const NOMES = { p: 'peão', n: 'cavalo', b: 'bispo', r: 'torre', q: 'dama', k: 'rei' };
export function miniatura(fen, orient = 'w') {
  let h = ''; fen.split(' ')[0].split('/').forEach((f, y) => { let x = 0; for (const c of f) { if (+c) x += +c; else { const cor = c < 'a' ? 'w' : 'b', [X, Y] = orient === 'w' ? [x, y] : [7 - x, 7 - y]; h += `<i class="p-${cor}${c.toUpperCase()}" style="left:${X * 12.5}%;top:${Y * 12.5}%"></i>`; x++; } } });
  return `<div class="mini" aria-hidden="true">${h}</div>`;
}
// Miniatura que joga a abertura: enquanto o mouse está sobre o cartão, as peças andam da posição inicial até a da figura.
export function animarMiniatura(mini, posicoes, orient) {
  const palco = document.createElement('div'); palco.setAttribute('aria-hidden', 'true');
  const tab = new Tabuleiro(palco, { orient }); palco.classList.add('na-mini'); palco.removeAttribute('role');
  mini.append(palco);
  let i = 0, timer;
  const passo = () => { const p = posicoes[i]; tab.mostrar(p.fen, { de: p.de, para: p.para, silencioso: true }); palco.removeAttribute('aria-label'); i++; if (i < posicoes.length) timer = setTimeout(passo, i === 1 ? 260 : 420); };
  passo();
  return () => { clearTimeout(timer); palco.remove(); };
}
export class Tabuleiro {
  constructor(el, { orient = 'w', aoJogar = null } = {}) {
    this.el = el; this.orient = orient; this.aoJogar = aoJogar; this.pecas = new Map(); this.sel = null; this.livre = !!aoJogar; this.meus = [];
    el.className = 'tabuleiro'; el.setAttribute('role', 'img');
    el.innerHTML = '<div class="marcas"></div><div class="coord" aria-hidden="true"></div><div class="pecas"></div><svg class="setas" viewBox="0 0 8 8" aria-hidden="true"></svg>';
    [this.mk, this.cd, this.pc, this.sv] = el.children;
    el.addEventListener('pointerdown', e => e.button === 2 ? this.desenhar(e) : this.pegar(e));
    el.addEventListener('contextmenu', e => e.preventDefault());
    this.coordenadas();
  }
  xy(c) { const x = COL.indexOf(c[0]), y = 8 - c[1]; return this.orient === 'w' ? [x, y] : [7 - x, 7 - y]; }
  casaEm(e) { const r = this.el.getBoundingClientRect(); let x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8); if (x < 0 || x > 7 || y < 0 || y > 7) return null; if (this.orient === 'b') { x = 7 - x; y = 7 - y; } return COL[x] + (8 - y); }
  coordenadas() {
    let h = ''; for (let i = 0; i < 8; i++) { const l = this.orient === 'w' ? i : 7 - i; h += `<b class="${i % 2 ? 'e' : 'c'}" style="left:.5%;top:${i * 12.5 + .4}%">${8 - l}</b><b class="${i % 2 ? 'c' : 'e'}" style="right:${(7 - i) * 12.5 + .7}%;bottom:.2%">${COL[l]}</b>`; } this.cd.innerHTML = h;
  }
  virar(o) { this.orient = o || (this.orient === 'w' ? 'b' : 'w'); this.coordenadas(); for (const [c, e] of this.pecas) this.por(e, c); this.marcar(); }
  por(e, c) { const [x, y] = this.xy(c); e.style.transform = `translate(${x * 100}%,${y * 100}%)`; }
  mostrar(fen, { de, para, setas = [], casas = [], silencioso = false } = {}) {
    if (!silencioso && this.fen && this.fen !== fen && de && para) tocar(somDoLance(this.pecas, fen, de, para));
    if (this.fen !== fen) this.meus = [];
    this.fen = fen; this.ult = de ? [de, para] : []; this.setas = setas; this.destaque = casas; this.sel = null;
    const alvo = new Map(); fen.split(' ')[0].split('/').forEach((f, y) => { let x = 0; for (const c of f) { if (+c) x += +c; else { alvo.set(COL[x] + (8 - y), (c < 'a' ? 'w' : 'b') + c.toUpperCase()); x++; } } });
    const novo = new Map(), sobra = [];
    for (const [c, e] of this.pecas) if (alvo.get(c) === e.dataset.p) { novo.set(c, e); alvo.delete(c); this.por(e, c); } else sobra.push([c, e]);
    for (const [c, p] of alvo) {
      let k = -1, melhor = 99; sobra.forEach(([o, e], i) => { if (e.dataset.p !== p) return; const d = Math.hypot(COL.indexOf(o[0]) - COL.indexOf(c[0]), o[1] - c[1]) - (o === de && c === para ? 50 : 0); if (d < melhor) { melhor = d; k = i; } });
      let e; if (k >= 0) e = sobra.splice(k, 1)[0][1]; else { e = document.createElement('div'); e.className = `peca p-${p}`; e.dataset.p = p; this.pc.append(e); }
      this.por(e, c); novo.set(c, e);
    }
    sobra.forEach(([, e]) => e.remove()); this.pecas = novo; this.marcar();
    this.el.setAttribute('aria-label', `Tabuleiro. ${[...novo].map(([c, e]) => `${NOMES[e.dataset.p[1].toLowerCase()]} ${e.dataset.p[0] === 'w' ? 'branco' : 'preto'} ${c}`).join(', ')}`);
  }
  marcar(extra = []) {
    const q = (c, k) => { const [x, y] = this.xy(c); return `<i class="${k}" style="left:${x * 12.5}%;top:${y * 12.5}%"></i>`; };
    let h = (this.ult || []).map(c => q(c, 'ult')).join('') + extra.map(([c, k]) => q(c, k)).join('');
    if (this.sel) { h += q(this.sel, 'sel'); for (const m of this.legais(this.sel)) h += q(m.to, m.captured ? 'cap' : 'pt'); }
    this.mk.innerHTML = h;
    const circulo = (c, k) => { const [x, y] = this.xy(c).map(v => v + .5); return `<circle class="${k}" cx="${x}" cy="${y}" r=".45"/>`; };
    this.sv.innerHTML = (this.destaque || []).map(c => circulo(c, '')).join('')
      + [...(this.setas || []), ...this.meus].map(s => { const [a, b, k = ''] = s; if (a === b) return circulo(a, k); const [x1, y1] = this.xy(a).map(v => v + .5), [x2, y2] = this.xy(b).map(v => v + .5), d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d, [g, w, p] = SETA[k] || SETA[''], fx = x2 - ux * p, fy = y2 - uy * p;
        return `<g class="${k}"><line x1="${x1 + ux * .3}" y1="${y1 + uy * .3}" x2="${fx}" y2="${fy}" style="stroke-width:${g}"/><polygon points="${x2 - ux * .04},${y2 - uy * .04} ${fx - uy * w},${fy + ux * w} ${fx + uy * w},${fy - ux * w}"/></g>`; }).join('');
  }
  apontar(setas) { this.setas = setas; this.marcar(); }
  // Marca casas (e setas) por um instante, sem mexer na posição: usado quando o texto cita uma casa.
  citar(casas, setas) { this.destaque = casas; this.setas = setas; this.marcar(); }
  legais(c) { return new Chess(this.fen).moves({ square: c, verbose: true }); }
  errar(c) { tocar('erro'); this.marcar([[c, 'erro']]); setTimeout(() => this.marcar(), 700); }
  // Botão direito: arrastar desenha uma seta sua, clicar marca a casa; repetir apaga. Mudar de posição limpa tudo.
  desenhar(e) {
    const a = this.casaEm(e); if (!a) return; e.preventDefault();
    const soltar = ev => {
      removeEventListener('pointerup', soltar); removeEventListener('pointercancel', soltar);
      const b = ev.type === 'pointerup' && this.casaEm(ev); if (!b) return;
      const k = this.meus.findIndex(s => s[0] === a && s[1] === b);
      if (k >= 0) this.meus.splice(k, 1); else this.meus.push([a, b, 'meu']);
      this.marcar();
    };
    addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar);
  }
  pegar(e) {
    if (e.button) return;
    if (this.meus.length) { this.meus = []; this.marcar(); }
    if (!this.livre || !this.aoJogar || this.el.querySelector('.promo')) return;
    const c = this.casaEm(e); if (!c) return;
    if (this.sel && this.sel !== c && this.legais(this.sel).some(m => m.to === c)) { e.preventDefault(); return this.tentar(this.sel, c); }
    const p = this.pecas.get(c); if (!p || p.dataset.p[0] !== this.fen.split(' ')[1]) { this.sel = null; return this.marcar(); }
    e.preventDefault(); const jaSel = this.sel === c; this.sel = c; this.marcar();
    const destinos = new Set(this.legais(c).map(m => m.to)), sobre = document.createElement('i'); sobre.className = 'sobre'; sobre.hidden = true; this.mk.append(sobre);
    const r = this.el.getBoundingClientRect(), t = r.width / 8; let moveu = false;
    const mover = ev => {
      if (!moveu && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 5) return;
      moveu = true; p.classList.add('arrasta'); p.style.transform = `translate(${ev.clientX - r.left - t / 2}px,${ev.clientY - r.top - t / 2}px)`;
      const d = this.casaEm(ev); sobre.hidden = !d || !destinos.has(d);
      if (!sobre.hidden) { const [x, y] = this.xy(d); sobre.style.left = `${x * 12.5}%`; sobre.style.top = `${y * 12.5}%`; }
    };
    const soltar = ev => {
      removeEventListener('pointermove', mover); removeEventListener('pointerup', soltar); removeEventListener('pointercancel', soltar); sobre.remove();
      if (!moveu) { if (jaSel) { this.sel = null; this.marcar(); } return; }
      const d = ev.type === 'pointerup' && this.casaEm(ev); this.por(p, c);
      if (d && d !== c && this.legais(c).some(m => m.to === d)) this.tentar(c, d);
      requestAnimationFrame(() => p.classList.remove('arrasta'));
    };
    addEventListener('pointermove', mover); addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar);
  }
  tentar(de, para) {
    const ops = this.legais(de).filter(m => m.to === para); this.sel = null; this.marcar();
    if (ops.length < 2) return this.aoJogar({ from: de, to: para });
    const cor = this.fen.split(' ')[1], d = document.createElement('div'); d.className = 'promo';
    d.innerHTML = ['q', 'n', 'r', 'b'].map(k => `<button class="p-${cor}${k.toUpperCase()}" data-k="${k}" aria-label="Promover a ${NOMES[k]}"></button>`).join('');
    d.onclick = e => { const k = e.target.dataset.k; if (k) { d.remove(); this.aoJogar({ from: de, to: para, promotion: k }); } }; this.el.append(d);
  }
}

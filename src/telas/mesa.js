// Peças comuns às telas com tabuleiro: moldura, barra de avaliação, análise e planilha de lances.
import { Tabuleiro } from '../tabuleiro.js';
import { analisar, parar, rotulo, fracao, pvSan } from '../motor.js';
import { prefs, salvarPref } from '../progresso.js';
import { lance, numero } from '../notacao.js';

const IC = {
  ini: 'M6 5v14M19 5l-9 7 9 7z', ant: 'M16 5l-9 7 9 7z', prox: 'M8 5l9 7-9 7z', fim: 'M18 5v14M5 5l9 7-9 7z',
  virar: 'M7 4v14M3.5 14.5L7 18l3.5-3.5M17 20V6M13.500 9.500L17 6l3.500 3.500',
};
const ic = k => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[k]}"/></svg>`;
const NAV = `<div class="nav">
  <button data-nav="ini" aria-label="Início">${ic('ini')}</button><button data-nav="ant" aria-label="Lance anterior">${ic('ant')}</button>
  <button data-nav="prox" aria-label="Próximo lance">${ic('prox')}</button><button data-nav="fim" aria-label="Fim da linha">${ic('fim')}</button></div>`;

export class Mesa {
  constructor(el, { orient, aoJogar, navegar, motor = true }) {
    el.innerHTML = `<div class="mesa"><aside class="roteiro"></aside>
      <section class="campo"><div class="jogo"><div class="barra" hidden><i></i><span></span></div><div></div></div>
        <div class="ferramentas">${navegar ? NAV : '<span class="espaco"></span>'}<button data-virar aria-label="Virar tabuleiro">${ic('virar')}</button>${motor ? '<button data-motor aria-pressed="false">Análise</button>' : ''}</div>
        <div class="analise" hidden></div></section>
      <section class="painel"></section></div>`;
    const q = s => el.querySelector(s);
    this.roteiro = q('.roteiro'); this.painel = q('.painel'); this.barra = q('.barra'); this.analise = q('.analise'); this.bt = q('[data-motor]');
    this.tab = new Tabuleiro(q('.jogo').lastElementChild, { orient, aoJogar });
    q('[data-virar]').onclick = () => { this.tab.virar(); this.pintarBarra(); };
    if (navegar) {
      q('.nav').onclick = e => { const b = e.target.closest('[data-nav]'); if (b) navegar(b.dataset.nav); };
      this.tecla = e => {
        if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
        const k = { ArrowLeft: 'ant', ArrowRight: 'prox', Home: 'ini', End: 'fim' }[e.key];
        if (k) { e.preventDefault(); navegar(k); }
      };
      addEventListener('keydown', this.tecla);
    }
    if (this.bt) this.bt.onclick = () => { salvarPref('motor', !prefs.motor); this.ligarMotor(); };
    this.usaMotor = motor; this.ligarMotor();
  }
  ligarMotor() {
    const on = this.usaMotor && prefs.motor;
    this.barra.hidden = this.analise.hidden = !on; this.bt?.setAttribute('aria-pressed', on);
    if (on && this.tab.fen) this.avaliar();
    else if (!on) { parar(); this.tab.apontar(this.setasBase || []); }
  }
  mostrar(fen, op = {}) {
    this.setasBase = op.setas || []; this.tab.mostrar(fen, op);
    if (this.usaMotor && prefs.motor) this.avaliar();
  }
  avaliar() {
    const fen = this.tab.fen;
    if (!this.analise.children.length) this.analise.innerHTML = '<p class="fraco">Calculando…</p>';
    analisar(fen, r => {
      if (this.fechada || !prefs.motor) return;
      if (r.erro) { this.analise.innerHTML = `<p>${r.erro}</p>`; return; }
      if (r.fen !== this.tab.fen) return;
      if (r.fim) { this.analise.innerHTML = '<p class="fraco">Partida encerrada nesta posição.</p>'; return; }
      this.melhor = r.linhas[0]; this.pintarBarra();
      const n0 = (+fen.split(' ')[5] - 1) * 2 + (fen.split(' ')[1] === 'w' ? 0 : 1);
      this.analise.innerHTML = r.linhas.map(l => `<button class="pv" data-uci="${l.pv[0]}"><b>${rotulo(l)}</b><span>${
        pvSan(fen, l.pv).map((x, i) => `${(n0 + i) % 2 === 0 || !i ? `${numero(n0 + i)}&nbsp;` : ''}${lance(x)}`).join(' ')}</span></button>`).join('')
        + `<p class="fraco">Stockfish, profundidade ${r.linhas[0].prof}. Positivo favorece as Brancas.</p>`;
      const u = r.linhas[0].pv[0];
      this.tab.apontar([...this.setasBase, [u.slice(0, 2), u.slice(2, 4), 'motor']]);
    });
  }
  pintarBarra() {
    if (!this.melhor) return;
    const f = fracao(this.melhor);
    this.barra.className = `barra ${this.tab.orient}`;
    this.barra.firstElementChild.style.height = `${(this.tab.orient === 'w' ? f : 1 - f) * 100}%`;
    this.barra.lastElementChild.textContent = rotulo(this.melhor).replace('+', '');
  }
  fechar() { this.fechada = true; if (this.tecla) removeEventListener('keydown', this.tecla); parar(); }
}

export function planilha(sans, atual, sinais = [], notas = []) {
  let h = '';
  for (let i = 0; i < sans.length; i += 2) {
    h += `<li><span>${i / 2 + 1}</span>`;
    for (const k of [i, i + 1]) h += sans[k] ? `<button data-i="${k + 1}" ${k + 1 === atual ? 'aria-current="step"' : ''} class="${notas[k] ? 'com-nota' : ''}">${lance(sans[k])}${sinais[k] || ''}</button>` : '<span></span>';
    h += '</li>';
  }
  return `<ol class="planilha">${h}</ol>`;
}
export const centrar = el => {
  const a = el.querySelector('.planilha [aria-current]'), c = a?.closest('.planilha');
  if (c) c.scrollTop = a.offsetTop - c.clientHeight / 2;
};

// Peças comuns às telas com tabuleiro: moldura, barra de avaliação, análise e planilha de lances.
import { Tabuleiro } from '../tabuleiro.js';
import { Chess } from 'chess.js';
import { analisar, parar, rotulo, fracao, pvSan, veredito } from '../motor.js';
import { prefs, salvarPref } from '../progresso.js';
import { lance, numero, esc } from '../notacao.js';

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
    this.jogo = q('.jogo'); this.roteiro = q('.roteiro'); this.painel = q('.painel'); this.barra = q('.barra'); this.analise = q('.analise'); this.bt = q('[data-motor]');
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
    // Prévia das linhas: passar o mouse (ou tocar) num lance mostra a posição a que ele leva.
    const k = e => e.target.closest?.('[data-k]');
    this.analise.addEventListener('pointerover', e => { const b = k(e); if (b && e.pointerType === 'mouse' && !this.fixo) this.previa(b); });
    this.analise.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !this.fixo) this.voltar(); });
    this.analise.addEventListener('click', e => {
      const b = k(e); if (!b || b.dataset.uci) return;
      if (this.fixo === b.dataset.id) this.voltar(); else { this.previa(b); this.fixo = b.dataset.id; }
    });
    q('.jogo').addEventListener('pointerdown', () => this.voltar(), true);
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
    this.voltar(); this.setasBase = op.setas || []; this.tab.mostrar(fen, op);
    if (this.usaMotor && prefs.motor) this.avaliar();
  }
  avaliar() {
    const fen = this.base = this.tab.fen; this.pendente = null;
    if (!this.analise.children.length) this.analise.innerHTML = '<p class="fraco">Calculando…</p>';
    analisar(fen, r => {
      if (this.fechada || !prefs.motor) return;
      if (r.erro) { this.analise.innerHTML = `<p>${r.erro}</p>`; return; }
      if (r.fen !== this.base) return;
      if (r.fim) { this.analise.innerHTML = '<p class="fraco">Partida encerrada nesta posição.</p>'; return; }
      this.melhor = r.linhas[0]; this.pintarBarra();
      const u = r.linhas[0].pv[0], seta = [u.slice(0, 2), u.slice(2, 4), 'motor'];
      if (this.vendo) { this.pendente = r; this.guardado.setas = [...this.setasBase, seta]; return; }
      this.desenharLinhas(r);
      this.tab.apontar([...this.setasBase, seta]);
    });
  }
  // Cada linha: avaliação, o lance sugerido em destaque e o veredito em palavras; embaixo, a continuação em pares de lances.
  desenharLinhas(r) {
    const fen = r.fen, [, vez, , , , num] = fen.split(' '), n0 = (num - 1) * 2 + (vez === 'w' ? 0 : 1);
    this.linhas = r.linhas.map(l => ({ l, sans: pvSan(fen, l.pv, 9) }));
    const lanceEm = (i, j, s) => `<i data-k="${j}" data-id="${i}:${j}" title="Ver a posição depois de ${numero(n0 + j)} ${esc(lance(s))}">${lance(s)}</i>`;
    this.analise.innerHTML = this.linhas.map(({ l, sans }, i) => {
      if (!sans.length) return '';
      let cont = '';
      for (let j = 1; j < sans.length; j++) {
        const branca = (n0 + j) % 2 === 0;
        if (branca || j === 1) cont += `${j > 1 ? '</span>' : ''}<span class="par"><em>${numero(n0 + j)}</em>`;
        cont += lanceEm(i, j, sans[j]);
      }
      const lado = l.v > 0 ? 'b' : l.v < 0 ? 'p' : 'n';
      return `<div class="pv"><div class="pv-topo"><b class="aval ${lado}" title="Vantagem em peões">${rotulo(l)}</b>`
        + `<button class="pv-lance" data-uci="${l.pv[0]}" data-k="0" data-id="${i}:0"><em>${numero(n0)}</em>${lance(sans[0])}</button>`
        + `<span class="pv-diz">${i ? `${i + 1}ª opção · ` : ''}${veredito(l)}</span></div>`
        + (cont ? `<div class="pv-cont">${cont}</span></div>` : '') + '</div>';
    }).join('')
      + `<p class="fraco pv-nota">Stockfish, profundidade ${r.linhas[0].prof}. O número é a vantagem em peões: + favorece as Brancas, − as Negras. Passe o mouse ou toque num lance para ver a posição.</p>`;
  }
  previa(b) {
    const [i, j] = b.dataset.id.split(':').map(Number), L = this.linhas?.[i]; if (!L) return;
    if (!this.vendo) this.guardado = { fen: this.tab.fen, ult: this.tab.ult, setas: this.tab.setas, casas: this.tab.destaque };
    const g = new Chess(this.base); let m; try { for (let t = 0; t <= j; t++) m = g.move(L.sans[t]); } catch { return; }
    this.vendo = b.dataset.id; this.fixo = null;
    this.tab.mostrar(g.fen(), { de: m.from, para: m.to, silencioso: true });
    this.jogo.classList.add('previa');
    this.analise.querySelectorAll('[data-k]').forEach(x => x.classList.toggle('ativo', x.dataset.id === this.vendo));
  }
  voltar() {
    if (!this.vendo) return;
    const g = this.guardado; this.vendo = this.fixo = null; this.jogo.classList.remove('previa');
    this.tab.mostrar(g.fen, { de: g.ult?.[0], para: g.ult?.[1], setas: g.setas, casas: g.casas, silencioso: true });
    if (this.pendente) { const r = this.pendente; this.pendente = null; this.desenharLinhas(r); }
    else this.analise.querySelectorAll('.ativo').forEach(x => x.classList.remove('ativo'));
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

// Peças comuns às telas com tabuleiro: moldura, barra de avaliação, análise e planilha de lances.
import { Tabuleiro } from '../tabuleiro.js';
import { Chess } from 'chess.js';
import { analisar, parar, rotulo, fracao, pvSan, veredito } from '../motor.js';
import { prefs, salvarPref } from '../progresso.js';
import { lance, numero, esc } from '../notacao.js';
import { alternar, conferir } from '../telacheia.js';

const IC = {
  ini: 'M6.500 5.500v13M17.500 5.500L11 12l6.500 6.500', ant: 'M15 5.500L8.500 12l6.500 6.500', prox: 'M9 5.500l6.500 6.500L9 18.500', fim: 'M17.500 5.500v13M6.500 5.500L13 12l-6.500 6.500',
  tocar: 'M8 5l10 7-10 7z', pausar: 'M8.500 6v12M15.500 6v12',
  virar: 'M7 4v14M3.5 14.5L7 18l3.5-3.5M17 20V6M13.500 9.500L17 6l3.500 3.500',
};
const ic = k => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[k]}"/></svg>`;
const NAV = `<div class="nav">
  <button data-nav="ini" aria-label="Início" title="Início (Home)">${ic('ini')}</button><button data-nav="ant" aria-label="Lance anterior" title="Lance anterior (←)">${ic('ant')}</button>
  <button data-nav="prox" aria-label="Próximo lance" title="Próximo lance (→)">${ic('prox')}</button><button data-nav="fim" aria-label="Fim da linha" title="Fim (End)">${ic('fim')}</button></div>`;

// As setas dos três melhores lances. O motor muda de ideia enquanto calcula, e redesenhar a cada passo faz as setas pularem:
// por isso uma ordem só aparece depois de se repetir em profundidades seguidas (duas para a primeira, três para trocar) ou no fim do cálculo.
const PROF_SETAS = 10;
function firmar(e, r) {
  const prof = r.linhas[0].prof, lances = r.linhas.map(l => l.pv[0]), ordem = lances.join(' ');
  if (!r.final) {
    if (prof < PROF_SETAS || prof === e.prof || r.linhas.some(l => l.prof !== prof)) return false;
    e.prof = prof; e.vezes = ordem === e.ultima ? e.vezes + 1 : 1; e.ultima = ordem;
    if (e.vezes < (e.ordem ? 3 : 2)) return false;
  }
  if (ordem === e.ordem) return false;
  e.ordem = ordem; e.setas = lances.map((u, i) => [u.slice(0, 2), u.slice(2, 4), `motor${i + 1}`]).reverse(); return true; // a do melhor lance por último, para ficar por cima
}

export class Mesa {
  // assistir: mostra o botão que passa os lances sozinho. tabuleiroPrimeiro: no celular, o tabuleiro vem antes do roteiro.
  constructor(el, { orient, aoJogar, navegar, motor = true, assistir = false, tabuleiroPrimeiro = false }) {
    el.innerHTML = `<div class="mesa${tabuleiroPrimeiro ? ' tabuleiro-primeiro' : ''}"><aside class="roteiro"></aside>
      <section class="campo"><div class="jogo"><div class="barra" hidden><i></i><span></span></div><div></div></div>
        <div class="ferramentas">${navegar ? NAV : '<span class="espaco"></span>'}${assistir ? `<button data-assistir aria-pressed="false"></button>` : ''}<button data-virar aria-label="Virar tabuleiro" title="Virar tabuleiro (F)">${ic('virar')}</button>${motor ? '<button data-motor aria-pressed="false" title="Análise do Stockfish (A)">Análise</button>' : ''}</div></section>
      <section class="lateral"><div class="analise" hidden></div><div class="painel"></div></section></div>`;
    const q = s => el.querySelector(s);
    this.moldura = q('.mesa'); this.navegar = navegar; this.btAssistir = q('[data-assistir]');
    this.jogo = q('.jogo'); this.roteiro = q('.roteiro'); this.painel = q('.painel'); this.barra = q('.barra'); this.analise = q('.analise'); this.bt = q('[data-motor]');
    this.tab = new Tabuleiro(q('.jogo').lastElementChild, { orient, aoJogar });
    const virar = q('[data-virar]').onclick = () => { this.tab.virar(); this.pintarBarra(); };
    conferir();
    if (navegar) {
      q('.nav').onclick = e => { const b = e.target.closest('[data-nav]'); if (b) { this.assistir(false); navegar(b.dataset.nav); } };
      this.painelClique = () => this.assistir(false);
      q('.painel').addEventListener('click', this.painelClique, true);
    }
    if (this.btAssistir) { this.assistir(false); this.btAssistir.onclick = () => this.assistir(!this.assistindo); }
    this.tecla = e => {
      if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || document.querySelector('dialog[open]')) return;
      const k = navegar && { ArrowLeft: 'ant', ArrowRight: 'prox', Home: 'ini', End: 'fim' }[e.key];
      if (k) { e.preventDefault(); this.assistir(false); return navegar(k); }
      if (e.key === ' ' && this.btAssistir && !/BUTTON|A|SUMMARY/.test(e.target.tagName)) { e.preventDefault(); this.assistir(!this.assistindo); }
      else if (e.key.toLowerCase() === 'f') virar();
      else if (e.key.toLowerCase() === 'a') this.bt?.click();
      else if (e.key.toLowerCase() === 't') alternar();
    };
    addEventListener('keydown', this.tecla);
    // Prévia das linhas: passar o mouse (ou tocar) num lance mostra a posição a que ele leva.
    const k = e => e.target.closest?.('[data-k]');
    this.analise.addEventListener('pointerover', e => { const b = k(e); if (b && e.pointerType === 'mouse' && !this.fixo) this.previa(b); });
    this.analise.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !this.fixo) this.voltar(); });
    this.analise.addEventListener('click', e => {
      if (e.target.closest('[data-linhas]')) { salvarPref('linhas', !prefs.linhas); this.voltar(); if (this.ultimo) this.desenharLinhas(this.ultimo); return; }
      const b = k(e); if (!b || b.dataset.uci && this.analise.onclick) return;   // no laboratório, tocar no lance sugerido joga
      if (this.fixo === b.dataset.id) this.voltar(); else { this.previa(b); this.fixo = b.dataset.id; }
    });
    q('.jogo').addEventListener('pointerdown', () => { this.assistir(false); this.voltar(); }, true);
    if (this.bt) this.bt.onclick = () => { salvarPref('motor', !prefs.motor); this.ligarMotor(); };
    this.usaMotor = motor; this.ligarMotor();
  }
  // Passa os lances sozinho. O tempo de cada lance acompanha o tamanho da explicação, para dar para ler.
  assistir(on) {
    clearTimeout(this.relogio); this.assistindo = on; if (!this.btAssistir) return;
    this.btAssistir.innerHTML = ic(on ? 'pausar' : 'tocar'); this.btAssistir.setAttribute('aria-pressed', on);
    this.btAssistir.setAttribute('aria-label', on ? 'Pausar' : 'Assistir aos lances'); this.btAssistir.title = on ? 'Pausar (espaço)' : 'Assistir aos lances (espaço)';
    if (!on) return;
    this.voltar();
    const espera = () => { const n = [...this.painel.querySelectorAll('.licao .nota')].reduce((s, x) => s + x.textContent.length, 0); return Math.min(8000, Math.max(1100, n * 45)); };
    const passo = () => {
      if (!this.assistindo || this.fechada) return;
      const antes = this.tab.fen; this.navegar('prox');
      if (this.tab.fen === antes) return this.assistir(false);
      this.relogio = setTimeout(passo, espera());
    };
    const antes = this.tab.fen; this.navegar('prox');
    if (this.tab.fen === antes) this.navegar('ini');   // já estava no fim: recomeça
    this.relogio = setTimeout(passo, espera());
  }
  ligarMotor() {
    const on = this.usaMotor && prefs.motor;
    this.moldura.classList.toggle('com-motor', !!on);
    this.barra.hidden = this.analise.hidden = !on; this.bt?.setAttribute('aria-pressed', on);
    if (on && this.tab.fen) this.avaliar();
    else if (!on) { parar(); this.tab.apontar(this.setasBase || []); }
  }
  mostrar(fen, op = {}) {
    this.voltar(); this.setasBase = op.setas || []; this.tab.mostrar(fen, op);
    if (this.usaMotor && prefs.motor) this.avaliar();
  }
  avaliar() {
    const fen = this.base = this.tab.fen, firme = { setas: [] }; this.pendente = null;
    if (!this.analise.children.length) this.analise.innerHTML = '<p class="fraco">Calculando…</p>';
    analisar(fen, r => {
      if (this.fechada || !prefs.motor) return;
      if (r.erro) { this.analise.innerHTML = `<p>${r.erro}</p>`; return; }
      if (r.fen !== this.base) return;
      if (r.fim) { this.analise.innerHTML = '<p class="fraco">Partida encerrada nesta posição.</p>'; return; }
      this.melhor = r.linhas[0]; this.pintarBarra();
      const mudou = firmar(firme, r), setas = [...this.setasBase, ...firme.setas];
      if (this.vendo) { this.pendente = r; this.guardado.setas = setas; return; }
      this.desenharLinhas(r);
      if (mudou) this.tab.apontar(setas);
    });
  }
  // Resumo: o melhor lance, a continuação em uma linha e as outras opções. "Mais" abre as três completas.
  // Cada linha: avaliação, o lance sugerido em destaque e o veredito em palavras; embaixo, a continuação em pares de lances.
  desenharLinhas(r) {
    this.ultimo = r; const tudo = !!prefs.linhas;
    const fen = r.fen, [, vez, , , , num] = fen.split(' '), n0 = (num - 1) * 2 + (vez === 'w' ? 0 : 1);
    this.linhas = r.linhas.map(l => ({ l, sans: pvSan(fen, l.pv, 9) }));
    const lanceEm = (i, j, s) => `<i data-k="${j}" data-id="${i}:${j}" title="Ver a posição depois de ${numero(n0 + j)} ${esc(lance(s))}">${lance(s)}</i>`;
    const troca = `<button class="pv-mais" data-linhas aria-expanded="${tudo}">${tudo ? 'Menos' : 'Mais'}</button>`;
    const outras = this.linhas.slice(1).filter(x => x.sans.length);
    this.analise.innerHTML = (tudo ? this.linhas : this.linhas.slice(0, 1)).map(({ l, sans }, i) => {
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
        + `<span class="pv-diz">${veredito(l)}</span>${i ? '' : troca}</div>`
        + (cont ? `<div class="pv-cont">${cont}</span></div>` : '') + '</div>';
    }).join('')
      + (tudo ? `<p class="fraco pv-nota">Vantagem em peões: + para as Brancas, − para as Negras. A seta mais forte é o melhor lance; as mais claras, a 2ª e a 3ª opções. Toque num lance para ver a posição. Profundidade ${r.linhas[0].prof}.</p>`
        : outras.length ? `<p class="pv-outras"><span>Outras</span>${outras.map(({ l, sans }, i) => `<button data-uci="${l.pv[0]}" data-k="0" data-id="${i + 1}:0">${lance(sans[0])} <em>${rotulo(l)}</em></button>`).join('')}</p>` : '');
    this.analise.classList.toggle('resumida', !tudo);
  }
  previa(b) {
    const [i, j] = b.dataset.id.split(':').map(Number), L = this.linhas?.[i]; if (!L) return;
    if (!this.vendo) this.guardado = { fen: this.tab.fen, ult: this.tab.ult, setas: this.tab.setas, casas: this.tab.destaque };
    const g = new Chess(this.base); let m; try { for (let t = 0; t <= j; t++) m = g.move(L.sans[t]); } catch { return; }
    if (this.assistindo) this.assistir(false);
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
  fechar() { this.fechada = true; clearTimeout(this.relogio); removeEventListener('keydown', this.tecla); parar(); }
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

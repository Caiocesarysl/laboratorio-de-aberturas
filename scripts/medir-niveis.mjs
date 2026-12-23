// Mede os níveis do computador com o Stockfish em profundidade 14 (não faz parte do npm test).
//   node scripts/medir-niveis.mjs erros [posições] [motores]     quanto cada nível erra em posições do acervo
//   node scripts/medir-niveis.mjs duelos [partidas] [motores]    cada nível contra o seguinte, a partir de aberturas do livro
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { Chess } from 'chess.js';
import { lerPartidas } from './ler-partidas.mjs';
import { hashPos } from '../src/hash.mjs';
import { NIVEIS, escolher, linhasDe } from '../src/niveis.mjs';

const [modo = 'erros', quantas = modo === 'erros' ? 200 : 24, motores = 4] = process.argv.slice(2);
const chance = c => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * c)) - 1), deUci = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
class Motor {
  constructor() {
    this.p = spawn(process.execPath, ['motor/stockfish-19-lite-single.js']); this.l = []; let b = '';
    this.p.stdout.on('data', d => { b += d; const ls = b.split('\n'); b = ls.pop(); ls.forEach(s => this.ler(s)); }); this.p.stdin.write('uci\n');
  }
  ler(s) {
    const m = s.match(/multipv (\d+) score (cp|mate) (-?\d+).* pv (\S+)/);
    if (m && !/bound/.test(s)) this.l[m[1] - 1] = { uci: m[4], v: m[2] === 'cp' ? +m[3] : m[3] > 0 ? 10000 - m[3] : -10000 - m[3] };
    if (s.startsWith('bestmove')) this.ok(this.l.filter(Boolean));
  }
  avaliar(fen, prof, n) { this.l = []; return new Promise(ok => { this.ok = ok; this.p.stdin.write(`setoption name MultiPV value ${n}\nposition fen ${fen}\ngo depth ${prof}\n`); }); }
  async jogar(fen, nivel, destino, vistas) { const l = await this.avaliar(fen, nivel.prof, linhasDe(nivel)); return nivel.erro === undefined ? l[0].uci : escolher(fen, l, nivel, { destino, vistas }); }
}
const time = Array.from({ length: +motores }, () => new Motor());
const repartir = (tarefas, f) => { const fila = [...tarefas]; return Promise.all(time.map(async m => { while (fila.length) await f(m, fila.shift()); })); };
const { partidas } = lerPartidas(), pct = x => `${(100 * x).toFixed(0)}%`.padStart(4);

if (modo === 'erros') {
  const passo = Math.max(1, Math.floor(partidas.length / quantas)), pos = [];
  partidas.forEach((p, k) => { if (k % passo) return; const i = 16 + (k * 7) % 40, x = p.lances[i - 1]; if (p.fens[i] && x) { const j = new Chess(p.fens[i - 1]); pos.push({ fen: p.fens[i], destino: j.move(x.san).to }); } });
  const r = NIVEIS.map(() => []), tempo = NIVEIS.map(() => []);
  await repartir(pos, async (m, { fen, destino }) => {
    const j = new Chess(fen); if (j.isGameOver()) return; const b = (await m.avaliar(fen, 14, 1))[0]; if (Math.abs(b.v) > 400) return;
    for (const [i, n] of NIVEIS.entries()) {
      const t = performance.now(), u = await m.jogar(fen, n, destino); tempo[i].push(performance.now() - t);
      const d = new Chess(fen); d.move(deUci(u)); const v = u === b.uci ? b.v : d.isCheckmate() ? 10000 : d.isGameOver() ? 0 : -(await m.avaliar(d.fen(), 13, 1))[0].v;
      r[i].push(Math.max(0, chance(b.v) - chance(v)));
    }
  });
  console.log(`${r[0].length} posições. Perda em pontos de chance de vitória.`);
  r.forEach((l, i) => { const f = x => pct(l.filter(y => y >= x).length / l.length), t = tempo[i].sort((a, b) => a - b); console.log(`${i + 1}. ${NIVEIS[i].nome.padEnd(14)} média ${(l.reduce((a, b) => a + b, 0) / l.length).toFixed(1).padStart(4)}  10+ ${f(10)}  15+ ${f(15)}  30+ ${f(30)}  tempo ${t[t.length >> 1].toFixed(0)} ms (90%: ${t[Math.floor(t.length * .9)].toFixed(0)})`); });
} else {
  const jogos = [], placar = NIVEIS.map(() => [0, 0, 0]);
  for (let i = 0; i + 1 < NIVEIS.length; i++) for (let k = 0; k < quantas; k++) jogos.push({ i, k });
  // Mostra cada duelo assim que ele termina: os níveis altos demoram bem mais.
  const mostrar = i => { const [v, e, d] = placar[i]; if (v + e + d === +quantas) console.log(`Nível ${i + 2} contra ${i + 1}: ${v} vitórias, ${e} empates, ${d} derrotas (${pct((v + e / 2) / quantas)} dos pontos)`); };
  await repartir(jogos, async (m, { i, k }) => {
    // Cada abertura é jogada duas vezes, com as cores trocadas.
    const j = new Chess(partidas[(k >> 1) * 23 % partidas.length].fens[8]), alto = 'wb'[k % 2]; let ult, res = null; const vistas = new Set();
    while (!j.isGameOver() && j.moveNumber() < 120) { vistas.add(hashPos(j.fen())); const u = await m.jogar(j.fen(), NIVEIS[j.turn() === alto ? i + 1 : i], ult, vistas); ult = u.slice(2, 4); j.move(deUci(u)); }
    if (j.isCheckmate()) res = j.turn() === alto ? 2 : 0; else res = 1; placar[i][res]++; mostrar(i);
  });
}
process.exit(0);

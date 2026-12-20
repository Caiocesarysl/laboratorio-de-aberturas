// Gera partidas/criticos.json: os momentos críticos de cada partida, segundo o Stockfish.
// Uso: node scripts/momentos-criticos.mjs [motores em paralelo, padrão 10] [profundidade, padrão 14]
// A análise bruta fica em .cache/criticos.json; rodar de novo só analisa partidas novas ou alteradas,
// e mudar os critérios abaixo não exige rodar o motor outra vez.
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { Chess } from 'chess.js';
import { lerPartidas } from './ler-partidas.mjs';
import { hashPos } from '../src/hash.mjs';
import { classificar, chance as chanceDe } from '../src/revisao.mjs';

const [, , MOTORES = 10, PROF = 14] = process.argv;
const CACHE = '.cache/criticos.json', SAIDA = 'partidas/criticos.json';
const INICIO = 8;          // ignora os 4 primeiros lances (teoria)
const POR_LADO = 6;

const cp = (t, v) => t === 'mate' ? (v > 0 ? 10000 - v : -10000 - v) : v;
const chance = chanceDe;

// ---------- Análise bruta (com cache) ----------
const { partidas } = lerPartidas();
const chave = p => hashPos(p.lances.map(l => l.uci).join(' ')) + `.${PROF}`;
fs.mkdirSync('.cache', { recursive: true });
const cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : {};
const fila = partidas.filter(p => !cache[p.id] || cache[p.id].k !== chave(p)).slice(0, +(process.env.LIMITE || Infinity));
console.log(`${partidas.length} partidas, ${fila.length} para analisar em profundidade ${PROF} com ${MOTORES} motores`);

function motor() {
  const e = spawn(process.execPath, ['motor/stockfish-19-lite-single.js']); let buf = '', fim, pv = [];
  e.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const s = buf.slice(0, i); buf = buf.slice(i + 1);
    const m = s.match(/ multipv (\d) score (cp|mate) (-?\d+)(?!.*bound).* pv (\S+)/); if (m) pv[m[1] - 1] = [m[4], cp(m[2], +m[3])];
    if (s.startsWith('bestmove')) fim(pv); } });
  e.stdin.write('uci\nsetoption name Hash value 32\nsetoption name MultiPV value 2\n');
  return { avaliar: fen => new Promise(r => { pv = []; fim = r; e.stdin.write(`position fen ${fen}\ngo depth ${PROF}\n`); }), fechar: () => e.kill() };
}
// Por posição: [melhor uci, nota do melhor, segundo uci, nota do segundo], do ponto de vista de quem joga.
async function analisar(p, m) {
  const j = new Chess(), r = [];
  for (let k = 0; k <= p.lances.length; k++) {
    if (k >= INICIO) {
      if (j.isCheckmate()) r[k] = [null, -10000]; else if (j.isGameOver()) r[k] = [null, 0];
      else { const pv = await m.avaliar(j.fen()); r[k] = [pv[0]?.[0], pv[0]?.[1] ?? 0, pv[1]?.[0], pv[1]?.[1]]; }
    }
    if (k < p.lances.length) j.move(p.lances[k].san);
  }
  return r;
}
let feitas = 0, salvo = Date.now();
await Promise.all(Array.from({ length: Math.min(+MOTORES, fila.length) }, async () => {
  const m = motor();
  while (fila.length) {
    const p = fila.shift(); cache[p.id] = { k: chave(p), r: await analisar(p, m) }; feitas++;
    if (Date.now() - salvo > 30000) { fs.writeFileSync(CACHE, JSON.stringify(cache)); salvo = Date.now(); console.log(`${feitas} partidas analisadas, faltam ${fila.length}`); }
  }
  m.fechar();
}));
fs.writeFileSync(CACHE, JSON.stringify(cache));

// ---------- Revisão e momentos críticos ----------
// A classificação de cada lance vem de src/revisao.js (a mesma usada no navegador para as partidas importadas).
// Base de aberturas: posição + lance de cada linha nomeada, para marcar os lances "Livro".
const livroSet = new Set();
for (const f of 'abcde') for (const l of fs.readFileSync(`dados/eco/${f}.tsv`, 'utf8').trim().split(/\r?\n/).slice(1)) {
  const j = new Chess(); for (const x of l.split('\t')[2].split(/\s+/).filter(x => !/^\d+\./.test(x))) { const h = hashPos(j.fen()); const m = j.move(x); livroSet.add(`${h}|${m.san}`); }
}
const san = (fen, uci) => { try { return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san; } catch { return null; } };
const criticos = {}, revisoes = {};
let total = 0;
for (const p of partidas) {
  const r = cache[p.id]?.r; if (!r) continue;
  const fens = [new Chess().fen()], mvs = []; { const j = new Chess(); for (const l of p.lances) { mvs.push(j.move(l.san)); fens.push(j.fen()); } }
  const av = r.map(x => x && { melhor: x[0], n1: x[1], segundo: x[2], n2: x[3] });
  const rv = classificar(fens, mvs, av, k => livroSet.has(`${hashPos(fens[k])}|${mvs[k].san}`));
  // Revisão: classes, precisão, curva de chance e o melhor lance onde houve imprecisão ou erro.
  const melhores = {}; for (const [k, u] of Object.entries(rv.melhores)) if ('IRPC'.includes(rv.classes[k])) melhores[k] = [san(fens[k], u), Math.round(rv.pares[k][0]), Math.round(rv.pares[k][1])];
  for (const [k, u] of Object.entries(rv.alternativas)) melhores[k] = [san(fens[k], u), Math.round(rv.pares[k][0]), Math.round(chance(av[k].n2))];
  revisoes[p.id] = { c: rv.classes, a: [rv.precisao.w, rv.precisao.b], s: rv.serie.map(x => x === null ? null : Math.round(x)), m: melhores };
  // Momentos críticos: lances excelentes/brilhantes e erros, no máximo POR_LADO de cada por lado.
  const lado = k => k % 2 ? 'b' : 'w', mover = (k, x) => k % 2 ? 100 - x : x, cand = { w: [], b: [] }, erros = { w: [], b: [] };
  for (let k = 0; k < mvs.length; k++) {
    const c = rv.classes[k], antes = rv.serie[k], depois = rv.serie[k + 1]; if (antes === null || depois === null) continue;
    const c1 = mover(k, antes), jog = mover(k, depois);
    if (c === 'E' || c === 'B') {
      const a = av[k], c2 = a.segundo ? chance(a.n2) : 0, apos = 'RCP'.includes(rv.classes[k - 1] || '-');
      cand[lado(k)].push([k, apos ? 'p' : 'u', a.segundo ? san(fens[k], a.segundo) : null, Math.round(c1), Math.round(c2), c1 - c2]);
    } else if ('RCP'.includes(c)) erros[lado(k)].push([k, c === 'C' ? 'g' : 'e', san(fens[k], rv.melhores[k]), Math.round(c1), Math.round(jog), c1 - jog]);
  }
  const m = [];
  for (const l of ['w', 'b']) m.push(...cand[l].sort((a, b) => b[5] - a[5]).slice(0, POR_LADO), ...erros[l].sort((a, b) => b[5] - a[5]).slice(0, POR_LADO));
  criticos[p.id] = m.sort((a, b) => a[0] - b[0]).map(x => x.slice(0, 5)); total += m.length;
}
const json = o => `${JSON.stringify(o).replace(/\},"/g, '},\n"').replace(/\]\],"/g, ']],\n"')}\n`;
fs.writeFileSync(SAIDA, json(criticos));
fs.writeFileSync('partidas/revisao.json', json(revisoes));
const cont = {}; for (const x of Object.values(revisoes)) for (const ch of x.c) cont[ch] = (cont[ch] || 0) + 1;
console.log(`${SAIDA}: ${total} momentos em ${Object.keys(criticos).length} partidas; partidas/revisao.json:`, cont);

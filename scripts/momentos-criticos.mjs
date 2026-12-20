// Gera partidas/criticos.json: os momentos críticos de cada partida, segundo o Stockfish.
// Uso: node scripts/momentos-criticos.mjs [motores em paralelo, padrão 10] [profundidade, padrão 14]
// A análise bruta fica em .cache/criticos.json; rodar de novo só analisa partidas novas ou alteradas,
// e mudar os critérios abaixo não exige rodar o motor outra vez.
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { Chess } from 'chess.js';
import { lerPartidas } from './ler-partidas.mjs';
import { hashPos } from '../src/hash.mjs';

const [, , MOTORES = 10, PROF = 14] = process.argv;
const CACHE = '.cache/criticos.json', SAIDA = 'partidas/criticos.json';
const INICIO = 8;          // ignora os 4 primeiros lances (teoria)
const DECISIVO = 12;       // melhor lance vale 12+ pontos de chance a mais que o segundo
const CASTIGO = 6;         // logo depois de um erro do adversário, basta 6+
const ERRO = 15, GRAVE = 30;
const POR_LADO = 6;
const MINIMO = 30;         // lance decisivo só conta se quem joga ainda tem 30%+ de chance (não é "ruim contra pior")

const cp = (t, v) => t === 'mate' ? (v > 0 ? 10000 - v : -10000 - v) : v;
const chance = c => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * c)) - 1);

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

// ---------- Momentos críticos ----------
// Lances "óbvios" não contam como decisivos: recapturar na casa da captura anterior, ou tirar do ataque
// uma peça ameaçada por outra de menor valor (ou sem defesa), sem capturar nem dar xeque.
const VALOR = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
function obvio(fen, mv, anterior) {
  if (mv.captured && anterior?.to === mv.to) return true;
  if (mv.captured || mv.san.includes('+') || mv.san.includes('#')) return false;
  const j = new Chess(fen), outro = mv.color === 'w' ? 'b' : 'w', atacantes = j.attackers(mv.from, outro);
  if (!atacantes.length) return false;
  const menor = atacantes.some(c => VALOR[j.get(c).type] < VALOR[mv.piece]), defendida = j.attackers(mv.from, mv.color).length > 0;
  return menor || !defendida;
}
const san = (fen, uci) => { try { return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san; } catch { return null; } };
const saida = {};
let total = 0;
for (const p of partidas) {
  const r = cache[p.id]?.r; if (!r) continue;
  const fens = [new Chess().fen()], mvs = []; { const j = new Chess(); for (const l of p.lances) { mvs.push(j.move(l.san)); fens.push(j.fen()); } }
  const cand = { w: [], b: [] }, erros = { w: [], b: [] }, errou = new Set();
  for (let k = INICIO; k < p.lances.length; k++) {
    const [melhor, n1, segundo, n2] = r[k], depois = r[k + 1]; if (!melhor || !depois) continue;
    const lado = k % 2 ? 'b' : 'w', c1 = chance(n1), jogada = chance(-depois[1]), perda = c1 - jogada;
    if (perda >= ERRO && p.lances[k].uci !== melhor) { erros[lado].push([k, 'e', san(fens[k], melhor), Math.round(c1), Math.round(jogada), perda]); errou.add(k); }
    // Lance decisivo encontrado: o jogador achou o melhor (ou equivalente) e o segundo melhor era bem pior.
    if (segundo === undefined || c1 < MINIMO) continue;
    const c2 = chance(n2), achou = p.lances[k].uci === melhor || jogada >= c1 - 3, depoisDeErro = errou.has(k - 1);
    if (achou && c1 - c2 >= (depoisDeErro ? CASTIGO : DECISIVO) && !obvio(fens[k], mvs[k], mvs[k - 1])) cand[lado].push([k, depoisDeErro ? 'p' : 'u', san(fens[k], segundo), Math.round(c1), Math.round(c2), c1 - c2]);
  }
  const m = [];
  for (const lado of ['w', 'b']) {
    m.push(...cand[lado].sort((a, b) => b[5] - a[5]).slice(0, POR_LADO));
    m.push(...erros[lado].sort((a, b) => b[5] - a[5]).slice(0, POR_LADO).map(e => { e[1] = e[5] >= GRAVE ? 'g' : 'e'; return e; }));
  }
  saida[p.id] = m.sort((a, b) => a[0] - b[0]).map(x => x.slice(0, 5)); total += m.length;
}
fs.writeFileSync(SAIDA, `${JSON.stringify(saida).replace(/\],"/g, '],\n"')}\n`);
console.log(`${SAIDA}: ${total} momentos em ${Object.keys(saida).length} partidas`);

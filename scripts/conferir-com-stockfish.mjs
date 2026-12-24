// Uso: node scripts/conferir-com-stockfish.mjs <caminho do stockfish-lite-single.js> [profundidade] [aulas, separadas por vírgula]
// Aponta lances das aulas que perdem muita avaliação sem estarem marcados com "?".
import { spawn } from 'node:child_process';
import os from 'node:os';
import { Chess } from 'chess.js';
import { lerAulas } from './ler-aulas.mjs';
const [, , motor, prof = 18, so] = process.argv;
const aulas = lerAulas().aulas.filter(a => !so || so.split(',').includes(a.id));
const fens = new Map();
for (const a of aulas) for (const l of a.linhas) {
  const j = new Chess(); l.fens = [j.fen()];
  for (const m of l.lances) { j.move(m.san); l.fens.push(j.fen()); }
  l.fens.forEach(f => fens.set(f, null));
}
const fila = [...fens.keys()];
async function trabalhador() {
  const p = spawn(process.execPath, [motor]); let buf = '', ult = '', fim;
  p.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const s = buf.slice(0, i); buf = buf.slice(i + 1);
    if (s.includes(' score ')) ult = s; if (s.startsWith('bestmove')) fim(s.split(' ')[1]); } });
  p.stdin.write('uci\nsetoption name Hash value 32\n');
  while (fila.length) {
    const f = fila.shift(), j = new Chess(f);
    if (j.isGameOver()) { fens.set(f, { cp: j.turn() === 'w' ? -10000 : 10000, m: '' }); continue; }
    const m = await new Promise(r => { fim = r; p.stdin.write(`position fen ${f}\ngo depth ${prof}\n`); });
    const [, t, v] = ult.match(/score (cp|mate) (-?\d+)/); let cp = t === 'cp' ? +v : (+v > 0 ? 10000 - v : -10000 - v);
    if (j.turn() === 'b') cp = -cp; fens.set(f, { cp, m: j.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }).san });
  }
  p.kill();
}
await Promise.all(Array.from({ length: Math.max(2, os.cpus().length) }, trabalhador));
for (const a of aulas) for (const l of a.linhas) {
  const av = l.fens.map(f => fens.get(f)); const avisos = [];
  l.lances.forEach((m, i) => { const s = i % 2 ? -1 : 1, perda = s * (av[i].cp - av[i + 1].cp);
    const ruim = m.sinal?.includes('?');
    if (Math.abs(av[i].cp) < 900 && ((perda > 55 && !ruim) || (ruim && perda < 40)))
      avisos.push(`   ${Math.floor(i / 2) + 1}${i % 2 ? '...' : '.'}${m.san}${m.sinal || ''} ${av[i].cp}→${av[i + 1].cp}, melhor ${av[i].m}`); });
  console.log(`${a.id} / ${l.nome}: final ${av.at(-1).cp} (${av.at(-1).m})`); avisos.forEach(x => console.log(x));
}

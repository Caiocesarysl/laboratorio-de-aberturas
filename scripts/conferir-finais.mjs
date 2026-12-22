// Confere os finais com a base exata do Lichess (tablebase.lichess.ovh): se cada posição tem mesmo o resultado prometido e se
// o juiz do app (src/finais.mjs com o Stockfish) concorda com ela, lance a lance, em partidas jogadas a partir de cada final.
//   node scripts/conferir-finais.mjs [profundidade]      As consultas ficam em .cache/finais.json.
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { Chess } from 'chess.js';
import { FINAIS, esperado, resultado, reiEPeao } from '../src/finais.mjs';

const PROF = +process.argv[2] || 16, MOTOR = 'motor/stockfish-19-lite-single.js', POSICOES = 5;
const arq = '.cache/finais.json', base = fs.existsSync(arq) ? JSON.parse(fs.readFileSync(arq, 'utf8')) : {};
let ultima = 0;
async function exato(fen) {
  const k = fen.split(' ').slice(0, 4).join('_'); if (base[k]) return base[k];
  await new Promise(r => setTimeout(r, Math.max(0, 600 - (Date.now() - ultima)))); ultima = Date.now();
  const r = await fetch(`https://tablebase.lichess.ovh/standard?fen=${fen.replaceAll(' ', '_')}`); if (!r.ok) throw new Error(`base de finais: ${r.status}`);
  const x = await r.json(), vez = fen.split(' ')[1], ad = vez === 'w' ? 'b' : 'w';
  const lado = (c, quem, outro) => /win/.test(c) ? quem : /loss/.test(c) ? outro : c === 'draw' ? '=' : null;
  return base[k] = { r: lado(x.category, vez, ad), m: Object.fromEntries(x.moves.map(m => [m.uci, lado(m.category, ad, vez)])) };
}
// Um motor por processo; a fila distribui as posições.
const fila = [], espera = new Map();
function motor() {
  const p = spawn(process.execPath, [MOTOR]); let buf = '', ult = null, atual = null;
  const proximo = () => { atual = fila.shift(); ult = null; if (atual) p.stdin.write(`ucinewgame\nposition fen ${atual}\ngo depth ${PROF}\n`); };
  p.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const s = buf.slice(0, i); buf = buf.slice(i + 1);
    const m = s.match(/score (cp|mate) (-?\d+)/); if (m && !/bound/.test(s)) ult = { tipo: m[1], v: +m[2] };
    if (s.startsWith('bestmove')) { const f = atual; atual = null; espera.get(f)?.({ ...ult, melhor: s.split(' ')[1] }); proximo(); } } });
  p.stdin.write('uci\nsetoption name Hash value 16\n'); return { p, acorda: () => { if (!atual) proximo(); } };
}
const motores = Array.from({ length: 6 }, motor), feito = new Map();
const avaliar = fen => feito.get(fen) || feito.set(fen, new Promise(ok => { espera.set(fen, ok); fila.push(fen); motores.forEach(m => m.acorda()); })).get(fen);

let casos = 0, falhas = 0, semente = 7; const sorte = () => (semente = semente * 16807 % 2147483647) / 2147483647;
for (const f of FINAIS) {
  const j = new Chess(f.fen); let erros = [], n = 0;
  for (let t = 0; t < POSICOES * 2 && !j.isGameOver(); t++) {
    const fen = j.fen(), x = await exato(fen);
    if (!t && x.r !== esperado(f)) { console.error(`${f.id}: a base diz ${x.r}, o app promete ${esperado(f)}`); process.exitCode = 1; }
    if (j.turn() === f.lado) {
      await Promise.all(Object.entries(x.m).map(async ([u, certo]) => {
        if (certo === null) return;
        const c = new Chess(fen); c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); const d = c.fen();
        const r = resultado(d, c.isGameOver() || reiEPeao(d) ? null : await avaliar(d)); n++;
        if ((r === esperado(f)) !== (certo === esperado(f))) { const a = await feito.get(d); erros.push(`${fen} ${u}: base ${certo}, app ${r}${a ? ` (${a.tipo} ${a.v})` : ''}`); }
      }));
    }
    // Segue por um lance que mantém o resultado (sorteado do lado do aluno, o do motor do outro lado).
    const bons = Object.entries(x.m).filter(([, r]) => r === esperado(f)).map(([u]) => u); if (!bons.length) break;
    const u = j.turn() === f.lado ? bons[Math.floor(sorte() * bons.length)] : (await avaliar(fen)).melhor;
    j.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
  }
  casos += n; falhas += erros.length; console.log(`${f.id}: ${n - erros.length} de ${n} lances julgados como na base`); erros.slice(0, 6).forEach(e => console.log(`   ${e}`));
}
motores.forEach(m => m.p.kill()); fs.mkdirSync('.cache', { recursive: true }); fs.writeFileSync(arq, JSON.stringify(base));
console.log(`${casos - falhas} de ${casos} iguais à base exata.`);

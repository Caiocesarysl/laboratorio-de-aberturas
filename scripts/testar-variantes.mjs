// Confere a escolha da abertura contra o computador e os níveis de força. Jogar todas as variantes é demorado:
// "node scripts/testar-variantes.mjs 2/4" confere só a segunda de quatro partes, para rodar as quatro ao mesmo tempo.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Chess } from 'chess.js';
const [parte, partes] = (process.argv[2] || '1/1').split('/').map(Number); let vez = 0;

// Escolha da abertura: o computador leva a partida até cada variante, dos dois lados, e avisa quando você sai do caminho
const { lerVariantes } = await import('./ler-variantes.mjs'), { criarMapa, falta, rumo } = await import('../src/alvos.mjs'), { hashPos } = await import('../src/hash.mjs');
const { aberturas, erros } = lerVariantes(); assert.deepEqual(erros, []);
const app = JSON.parse(fs.readFileSync('laboratorio.html', 'utf8').match(/<script type="application\/json" id="dados">(.*?)<\/script>/s)[1]);
assert.deepEqual(app.variantes, aberturas, 'laboratorio.html está desatualizado: rode npm run build');
const mapa = criarMapa(app.livro, app.ligacoes), jogarUci = (j, u) => j.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
const posicoes = sans => { const j = new Chess(), hs = [hashPos(j.fen())]; for (const s of sans) { j.move(s); hs.push(hashPos(j.fen())); } return { j, hs }; };
for (const a of aberturas) for (const v of [a, ...a.vs]) {
  if (vez++ % partes !== parte - 1) continue;
  // Você segue a linha; em cada vez do computador, o lance dele tem de continuar levando à variante, até ela aparecer.
  for (const eu of [0, 1]) {
    const { j, hs } = posicoes([]);
    for (let k = 0; falta(mapa, v, hs) !== 0; k++) {
      assert.ok(k <= v.n, `${a.nome}, ${v.nome}: não chegou`); const l = rumo(mapa, v, hs.at(-1)); assert.ok(l.length, `${a.nome}, ${v.nome}: sem caminho`);
      const seu = v.sans[k]; let u = l[k % 2 === eu ? 0 : l.length - 1].uci; // o computador pega até o caminho mais raro
      if (k % 2 === eu) { try { const c = new Chess(j.fen()), m = c.move(seu).lan; if (l.some(x => x.uci === m)) u = m; } catch { /* transpôs: segue o mapa */ } }
      jogarUci(j, u); hs.push(hashPos(j.fen()));
    }
  }
}
const dama = aberturas.find(a => a.id === 'gambito-da-dama'), va = n => dama.vs.find(v => v.nome === n), lances = (v, t) => { const { j, hs } = posicoes(t.split(' ')); return rumo(mapa, v, hs.at(-1)).map(x => jogarUci(new Chess(j.fen()), x.uci).san); };
assert.deepEqual(lances(va('Aceito'), 'd4 d5 c4'), ['dxc4']); assert.deepEqual(lances(va('Recusado'), 'd4 d5 c4'), ['e6']);
const estado = (v, t) => falta(mapa, v, posicoes(t.split(' ')).hs);
assert.equal(estado(va('Aceito'), 'd4 d5 Nf3 Nf6 c4 dxc4'), 0, 'outra ordem de lances também chega');
assert.equal(estado(va('Recusado'), 'c4 e6 d4 d5'), 0); assert.equal(estado(va('Aceito'), 'd4 d5 c4 dxc4 e4 e5'), 0, 'depois de chegar, continua valendo');
for (const n of ['Aceito', 'Recusado']) for (const t of ['e4', 'f4', 'd4 d5 e3', 'd4 d5 Bf4']) assert.equal(estado(va(n), t), null, `${n}: ${t} sai do caminho`);
assert.notEqual(estado(va('Aceito'), 'd4 d5 Nf3'), null); assert.equal(estado(va('Recusado, Variante das Trocas'), 'd4 d5 c4 dxc4'), null);

// Níveis: cada um erra menos que o anterior, nunca passa do teto e só joga lances avaliados
const { NIVEIS, escolher } = await import('../src/niveis.mjs');
let semente = 7; const sorte = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
const meio = 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', av = new Chess(meio).moves({ verbose: true }).map((m, k) => ({ uci: m.lan, v: 40 - k * 25 }));
const queda = v => { const c = x => 100 / (1 + Math.exp(-0.00368208 * x)); return c(40) - c(v); };
const taxas = NIVEIS.slice(0, -1).map(n => {
  let ruins = 0; for (let k = 0; k < 4000; k++) { const u = escolher(meio, av, n, { sorte }), p = queda(av.find(x => x.uci === u).v); if (p >= 10) { ruins++; assert.ok(p <= n.teto); } } return ruins / 4000;
});
taxas.forEach((t, i) => { assert.ok(Math.abs(t - NIVEIS[i].erro) < .03, `${NIVEIS[i].nome}: ${t}`); if (i) assert.ok(t < taxas[i - 1]); });
assert.equal(escolher('7k/5Q2/6K1/8/8/8/8/8 w - - 0 1', [{ uci: 'f7g7', v: 10000 }], NIVEIS[0], { sorte }), 'f7g7');
console.log(`${aberturas.length} aberturas e ${aberturas.reduce((n, a) => n + a.vs.length, 0)} variantes para jogar contra o computador, e ${NIVEIS.length} níveis conferidos.`);


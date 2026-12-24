// Confere as regras que mexem no seu progresso e a leitura de textos: revisão espaçada, código para levar o
// progresso a outro aparelho, junção das partidas do Meu Jogo, PGN em português e rotas viradas em setas.
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const DIA = 864e5;
const loja = new Map();
globalThis.localStorage = { getItem: k => loja.get(k) ?? null, setItem: (k, v) => loja.set(k, v), removeItem: k => loja.delete(k) };

// Cada chamada carrega o módulo de novo, como se o app fosse aberto outra vez.
const codigo = {};
async function abrir(arquivo) {
  codigo[arquivo] ||= (await build({ entryPoints: [arquivo], bundle: true, format: 'esm', write: false })).outputFiles[0].text;
  return import(`data:text/javascript;base64,${Buffer.from(`${codigo[arquivo]}\n//${Math.random()}`).toString('base64')}`);
}
const guardado = () => JSON.parse(loja.get('laboratorio-aberturas'));
const adiantarRelogio = dias => { const d = guardado(); for (const r of Object.values(d.linhas)) if (r.prox) r.prox -= dias * DIA; loja.set('laboratorio-aberturas', JSON.stringify(d)); };

// Revisão espaçada
let p = await abrir('src/progresso.js');
assert.equal(p.concluir('a/1', true), 1, 'a primeira vez sem erro volta amanhã');
assert.equal(p.concluir('a/1', true), 1, 'repetir no mesmo dia não adianta a revisão');
assert.equal(p.registro('a/1').etapa, 1);
assert.equal(p.vencida('a/1'), false);
adiantarRelogio(1); p = await abrir('src/progresso.js');
assert.equal(p.vencida('a/1'), true, 'no dia marcado, pede revisão');
assert.equal(p.concluir('a/1', true), 3);
adiantarRelogio(3); p = await abrir('src/progresso.js');
assert.equal(p.concluir('a/1', true), 7);
assert.equal(p.dominada('a/1'), true);
assert.equal(p.concluir('a/1', false), 1, 'errar traz a linha de volta para amanhã, mesmo antes do dia');
assert.equal(p.registro('a/1').etapa, 2);
assert.equal(p.sequencia(), 1);
assert.equal(p.ultimosDias(8).length, 8);
assert.equal(p.ultimosDias(8).at(-1).feitas, 5);

// Progresso guardado pela versão anterior, sem os dias de estudo
loja.set('laboratorio-aberturas', JSON.stringify({ linhas: { 'x/1': { etapa: 3, prox: Date.now() + 5 * DIA } }, prefs: { notacao: 'fig' } }));
p = await abrir('src/progresso.js');
assert.equal(p.dominada('x/1'), true); assert.equal(p.prefs.notacao, 'fig'); assert.equal(p.sequencia(), 0);

// Código de progresso: vai e volta, junta sem apagar e recusa texto estragado
p.concluir('x/2', true); p.marcarPartida('partida/z', 80);
const cod = await p.gerarCodigo();
loja.clear(); p = await abrir('src/progresso.js');
p.concluir('so-aqui', true); p.marcarPartida('partida/z', 90);
await p.lerCodigo(`  ${cod.slice(0, 20)}\n${cod.slice(20)}  `);
assert.equal(p.registro('x/1').etapa, 3); assert.equal(p.registro('x/2').etapa, 1);
assert.equal(p.registro('so-aqui').etapa, 1, 'o que só existe neste aparelho continua');
assert.equal(p.registro('partida/z').melhor, 90, 'vale o melhor aproveitamento dos dois');
const antes = loja.get('laboratorio-aberturas');
await assert.rejects(p.lerCodigo('qualquer coisa')); await assert.rejects(p.lerCodigo(cod.slice(0, -12)));
assert.equal(loja.get('laboratorio-aberturas'), antes, 'um código estragado não muda nada');

// Aparelho sem compactação: o código vai por extenso e é lido do mesmo jeito
const CS = globalThis.CompressionStream; delete globalThis.CompressionStream;
const simples = await p.gerarCodigo(); globalThis.CompressionStream = CS;
assert.match(simples, /^LAB0:/); loja.clear(); p = await abrir('src/progresso.js'); await p.lerCodigo(simples);
assert.equal(p.registro('x/1').etapa, 3);

// Repertório e anotações: vão no código, e em cada item vale a escolha mais recente
const espera = () => new Promise(ok => setTimeout(ok, 5));
loja.clear(); p = await abrir('src/progresso.js');
p.mudarRepertorio(['a/1', 'a/2'], true); p.anotar('h1', 'meu plano <b>', 'e2e4-e7e5'); p.anotar('h2', 'x', 'fen:8~8_w_-_-_0_1');
assert.equal(p.noRepertorio('a/1'), true); assert.equal(p.anotacao('h1'), 'meu plano <b>');
const comRep = await p.gerarCodigo(); await espera();
p.mudarRepertorio('a/2', false); p.anotar('h1', '', ''); p = await abrir('src/progresso.js');
assert.equal(p.noRepertorio('a/2'), false, 'a escolha continua depois de fechar o app'); assert.equal(p.anotacoes().length, 1);
await p.lerCodigo(comRep);
assert.equal(p.noRepertorio('a/2'), false, 'um código antigo não traz de volta a linha tirada depois'); assert.equal(p.anotacao('h1'), '', 'nem a anotação apagada depois');
loja.clear(); p = await abrir('src/progresso.js'); const lido = await p.lerCodigo(comRep);
assert.equal(lido.novos, 4); assert.equal(p.noRepertorio('a/2'), true); assert.equal(p.anotacoes().find(x => x.h === 'h1').c, 'e2e4-e7e5');
const sujo = `LAB0:${Buffer.from(JSON.stringify({ notas: { h: { t: 'oi', q: 1, c: '"><img src=x>' } }, rep: { z: { s: 1 } } })).toString('base64')}`;
await p.lerCodigo(sujo); assert.equal(p.anotacoes().find(x => x.h === 'h').c, '', 'endereço estranho não entra'); assert.equal(p.noRepertorio('z'), false);

// Leitura de partidas e explicações
const n = await abrir('src/notacao.js');
const ingles = '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Bxc6 dxc6 5. O-O Qd6 6. Re1 *', portugues = '[White "Dora"]\n\n1. e4 e5 2. Cf3 Cc6 {o cavalo Cf6 vem depois} 3. Bb5 a6 4. Bxc6 dxc6 5. O-O Dd6 6. Te1 *';
assert.deepEqual(n.lerPgn(portugues).history(), n.lerPgn(ingles).history());
assert.equal(n.lerPgn('1. e4 d5 2. exd5 c6 3. dxc6 Cf6 4. cxb7 Dc7 5. bxa8=D').history().at(-1), 'bxa8=Q');
assert.throws(() => n.lerPgn('isto não é uma partida'));
const posicao = '4k3/7R/r7/3KP3/8/8/8/8 b - - 0 1'; assert.equal(n.lerCaminhoFen(n.caminhoFen(posicao)), posicao); assert.equal(n.lerCaminhoFen('e2e4-e7e5'), null);
assert.deepEqual(n.rotas('a viagem típica: b1-d2-f1-g3'), [['b1', 'd2'], ['d2', 'f1'], ['f1', 'g3']]);
assert.deepEqual(n.rotas('a cadeia d4-e5'), []);
assert.deepEqual(n.casas('O bispo mira f7 pela diagonal a2-g8'), ['f7']);

// Meu Jogo: uma importação nova não apaga as partidas antigas, os exercícios nem as revisões já feitas
globalThis.document = { getElementById: () => ({ textContent: JSON.stringify({ aulas: [], nomes: [], linhas: 0, livro: '', partidas: [] }) }) };
const m = await abrir('src/meujogo.js');
const velho = { partidas: [{ id: '3', data: 3, rv: { a: 1 } }, { id: '2', data: 2, e: [[5]] }, { id: '1', data: 1 }] };
const novo = { partidas: [{ id: '4', data: 4 }, { id: '3', data: 3 }, { id: '2', data: 2 }] };
assert.equal(m.juntar(velho, novo), 1);
assert.deepEqual(novo.partidas.map(g => g.id), ['4', '3', '2', '1']);
assert.deepEqual(novo.partidas[1].rv, { a: 1 }); assert.deepEqual(novo.partidas[2].e, [[5]]);

// O que jogam contra você: conta os lances dos adversários e junta a mesma posição alcançada em outra ordem
const jogos = [['w', 'd4 Nf6 c4 e6 Nc3 Bb4', 'v'], ['w', 'd4 e6 c4 Nf6 Nc3 d5', 'd'], ['w', 'c4 e6 d4 Nf6 Nc3 Bb4', 'e'], ['b', 'd4 Nf6 c4 e6 Nf3', 'v'], ['w', 'e4 e5', 'v']].map(([cor, sans, res]) => ({ cor, sans, res }));
const contra = m.lancesContra({ partidas: jogos }, 'd4 Nf6 c4 e6 Nc3'.split(' '), 'w');
assert.deepEqual(contra.map(x => [x.san, x.n, x.placar.pct]), [['Bb4', 2, 75], ['d5', 1, 0]]);
assert.deepEqual(m.lancesContra({ partidas: jogos }, ['d4'], 'b'), [], 'na sua vez não há lance do adversário');
assert.deepEqual(m.lancesContra({ partidas: jogos }, 'd4 Nf6 c4 e6'.split(' '), 'b').map(x => x.san), ['Nf3']);

// Finais: a tabela de rei e peão e o fim de cada exercício
const { FINAIS, reiEPeao, resultado, esperado, fimDoFinal, lanceIncomodo } = await import('../src/finais.mjs'), { Chess } = await import('chess.js');
for (const [fen, r] of [['4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', 'w'], ['4k3/8/8/4K3/4P3/8/8/8 b - - 0 1', '='], ['3k4/8/3K4/3P4/8/8/8/8 b - - 0 1', 'w'], ['8/8/8/8/P4k2/8/8/7K b - - 0 1', '='], ['8/8/8/8/P4k2/8/8/7K w - - 0 1', 'w'],
  ['8/8/8/4p3/4k3/8/8/4K3 b - - 0 1', 'b'], ['7k/8/8/8/8/8/p7/1K6 w - - 0 1', '='], ['8/8/8/2k5/P7/1K6/8/8 b - - 0 1', '=']]) assert.equal(reiEPeao(fen), r, fen);
assert.equal(new Set(FINAIS.map(f => f.id)).size, FINAIS.length);
for (const f of FINAIS) {
  const j = new Chess(f.fen); assert.equal(j.turn(), f.lado, f.id); assert.equal(j.isGameOver(), false); assert.equal(fimDoFinal(f, j, 0), null);
  const exato = reiEPeao(f.fen); if (exato) assert.equal(exato, esperado(f), f.id);
  for (const k of ['nome', 'resumo', 'cuidado', 'nivel', 'grupo']) assert.ok(f[k], `${f.id}: ${k}`); assert.ok(f.passos.length >= 3 && (f.meta !== 'empate' || f.n));
}
assert.equal(resultado('7k/5Q2/8/8/8/8/8/K7 b - - 0 1', { tipo: 'cp', v: -900 }), '=', 'afogamento é empate');
assert.equal(fimDoFinal(FINAIS[0], new Chess('7k/6Q1/6K1/8/8/8/8/8 b - - 0 1'), 7).ok, true);
assert.equal(reiEPeao((() => { const j = new Chess('4k3/8/8/4K3/4P3/8/8/8 b - - 0 1'); j.move('Ke7'); const u = lanceIncomodo(j.fen()); j.move({ from: u.slice(0, 2), to: u.slice(2, 4) }); return j.fen(); })()), '=', 'o adversário também mantém o empate');

// Táticas: posições e soluções legais, com você jogando depois do lance do adversário
import fs from 'node:fs';
const { lerAulas } = await import('./ler-aulas.mjs'), ids = new Set(lerAulas().aulas.map(a => a.id)), taticas = JSON.parse(fs.readFileSync('taticas/taticas.json', 'utf8'));
assert.equal(new Set(taticas.map(t => t.id)).size, taticas.length, 'nenhum golpe repetido');
for (const t of taticas) {
  assert.ok(ids.has(t.a), t.id); const j = new Chess(t.f), us = t.s.split(' '); assert.equal(us.length % 2, 0, `${t.id}: a solução termina com o seu lance`);
  us.forEach(u => j.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })); if (t.g.some(g => /^mateIn/.test(g))) assert.ok(j.isCheckmate(), `${t.id}: deveria ser mate`);
}
console.log(`${taticas.length} táticas em ${new Set(taticas.map(t => t.a)).size} aberturas e ${FINAIS.length} finais conferidos.`);

// Escolha da abertura: o computador leva a partida até cada variante, dos dois lados, e avisa quando você sai do caminho
const { lerVariantes } = await import('./ler-variantes.mjs'), { criarMapa, falta, rumo } = await import('../src/alvos.mjs'), { hashPos } = await import('../src/hash.mjs');
const { aberturas, erros } = lerVariantes(); assert.deepEqual(erros, []);
const app = JSON.parse(fs.readFileSync('laboratorio.html', 'utf8').match(/<script type="application\/json" id="dados">(.*?)<\/script>/s)[1]);
assert.deepEqual(app.variantes, aberturas, 'laboratorio.html está desatualizado: rode npm run build');
const mapa = criarMapa(app.livro, app.ligacoes), jogarUci = (j, u) => j.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
const posicoes = sans => { const j = new Chess(), hs = [hashPos(j.fen())]; for (const s of sans) { j.move(s); hs.push(hashPos(j.fen())); } return { j, hs }; };
for (const a of aberturas) for (const v of [a, ...a.vs]) {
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

console.log('Revisão espaçada, repertório, anotações, código de progresso, Meu Jogo, PGN em português e rotas: tudo certo.');

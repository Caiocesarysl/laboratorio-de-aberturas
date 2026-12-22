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

// Leitura de partidas e explicações
const n = await abrir('src/notacao.js');
const ingles = '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Bxc6 dxc6 5. O-O Qd6 6. Re1 *', portugues = '[White "Dora"]\n\n1. e4 e5 2. Cf3 Cc6 {o cavalo Cf6 vem depois} 3. Bb5 a6 4. Bxc6 dxc6 5. O-O Dd6 6. Te1 *';
assert.deepEqual(n.lerPgn(portugues).history(), n.lerPgn(ingles).history());
assert.equal(n.lerPgn('1. e4 d5 2. exd5 c6 3. dxc6 Cf6 4. cxb7 Dc7 5. bxa8=D').history().at(-1), 'bxa8=Q');
assert.throws(() => n.lerPgn('isto não é uma partida'));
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

console.log('Revisão espaçada, código de progresso, Meu Jogo, PGN em português e rotas: tudo certo.');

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

// PGN com variantes: cada caminho vira uma linha que termina no lance de quem estuda
const { lerVariantes: lerPgnVar } = await import('../src/pgn.mjs');
const pgnVar = '[Event "Meu estudo: Caro-Kann"]\n\n1. e4 {Peão do rei [%cal Ge2e4]} c6 2. d4 (2. Nc3 d5 3. Nf3 (3. exd5 cxd5) 3... Bg4) 2... d5 $1 3. e5 Bf5 4. Nf3 *\n\n[Event "Outra"]\n\n1. e4 c6 2. d4 d5 *';
let v = lerPgnVar(pgnVar, 'b');
assert.deepEqual(v.linhas.map(l => l.sans.join(' ')), ['e4 c6 d4 d5 e5 Bf5', 'e4 c6 Nc3 d5 Nf3 Bg4', 'e4 c6 Nc3 d5 exd5 cxd5'], 'começos repetidos não viram linha');
assert.deepEqual(v.linhas.map(l => l.desvio), [-1, 2, 4]); assert.equal(v.notas[0].t, 'Peão do rei'); assert.deepEqual(v.notas[0].ucis, ['e2e4']);
v = lerPgnVar('1. e4 e5 2. Cf3 (2. f4 exf4 3. Cf3) Cc6 3. Bb5 a6 4. O-O', 'w');
assert.deepEqual(v.linhas.map(l => l.sans.join(' ')), ['e4 e5 Nf3 Nc6 Bb5 a6 O-O', 'e4 e5 f4 exf4 Nf3'], 'lances em português');
v = lerPgnVar('[Event "a"]\n\n1. e4 e5 2. Ke3 *\n\n[Event "b"]\n[FEN "4k3/8/8/8/8/8/8/4K3 w - - 0 1"]\n\n1. Kd2 *\n\n[Event "c"]\n\n1.d4 d5 2.c4 1/2-1/2', 'w');
assert.equal(v.falhas.length, 1); assert.equal(v.outraPosicao, 1); assert.deepEqual(v.linhas.map(l => l.sans.join(' ')), ['d4 d5 c4']);
assert.equal(lerPgnVar('isto não é uma partida', 'w').linhas.length, 0);

// Suas linhas: guardar, treinar, comparar com as partidas e levar a outro aparelho
loja.clear();
const juntos = (await build({ stdin: { contents: "export * from './src/minhas.js'; export * as p from './src/progresso.js'; export * as r from './src/repertorio.js'; export * as mj from './src/meujogo.js'; export * as ul from './src/ultimas.js';", resolveDir: '.' }, bundle: true, format: 'esm', write: false })).outputFiles[0].text;
const abrirTudo = () => import(`data:text/javascript;base64,${Buffer.from(`${juntos}\n//${Math.random()}`).toString('base64')}`);
let x = await abrirTudo();
assert.equal(x.importarPgn(pgnVar, 'b').novas, 3); assert.equal(x.importarPgn(pgnVar, 'b').novas, 0, 'importar de novo não repete');
assert.equal(x.minhas()[1].nome, 'Meu estudo: Caro-Kann, 2. Nc3'); assert.equal(x.p.anotacoes().length, 1);
let s = x.salvar([{ nome: 'Mais longa', lado: 'b', sans: 'e4 c6 d4 d5 e5 Bf5 Nf3 e6'.split(' ') }]); assert.equal(s.substituidas, 1); assert.equal(x.minhas().length, 3);
assert.equal(x.salvar([{ nome: 'z', lado: 'b', sans: ['e4', 'c6'] }]).repetidas, 1); assert.equal(x.salvar([{ nome: 'z', lado: 'w', sans: ['e4'] }]).novas, 1, 'a mesma sequência da outra cor é outra linha');
x = await abrirTudo(); assert.equal(x.minhas().length, 4, 'as linhas continuam depois de fechar o app');
const [l1, l2] = x.r.repertorio('b').filter(l => l.sans[2] === 'Nc3'), idM = l => x.p.idLinha(l.aula, l);
assert.equal(x.r.inicioDoTreino(l2), 0); x.p.concluir(idM(l1), true); assert.equal(x.r.inicioDoTreino(l2), 4, 'o começo jogado hoje em outra linha não se repete');
assert.equal(l1.lances[0].uci, 'e2e4'); assert.equal(l1.h.length, l1.sans.length + 1);
const jogo = sans => ({ cor: 'b', sans, data: 1, res: 'd' }), dd = { versao: '', partidas: [jogo('e4 c6 d4 d5 exd5 cxd5'), jogo('e4 c6 d4 d5 e5 c5'), jogo('e4 c6 Nc3 d5')] };
assert.equal(x.mj.atualizarAnalise(dd), true); assert.deepEqual(dd.partidas.map(g => g.d.saida.tipo), ['adv', 'meu', 'fim']); assert.equal(dd.partidas[1].d.saida.esperado[0].san, 'Bf5');
assert.equal(x.mj.atualizarAnalise(dd), false); x.salvar([{ nome: 'Troca', lado: 'b', sans: 'e4 c6 d4 d5 exd5 cxd5'.split(' ') }]);
assert.equal(x.mj.atualizarAnalise(dd), true); assert.equal(dd.partidas[0].d.saida.tipo, 'fim', 'a resposta salva tira o lance da lista');
// Partidas novas: quem saiu primeiro do repertório, e a busca que não repete, não apaga e não atropela
const comp = x.ul.comparador(), oQue = (cor, sans) => { const r = comp({ cor, sans }); return r && [r.tipo, r.k, r.san, r.esperado?.map(e => e.san).join()]; };
assert.deepEqual(oQue('b', 'e4 c6 d4 d5 e5 c5 Nf3'), ['meu', 5, 'c5', 'Bf5']); assert.deepEqual(oQue('b', 'd4 d5'), ['adv', 0, 'd4', 'e4']);
assert.deepEqual(oQue('b', 'e4 c6 d4 d5 exd5 cxd5 Bd3'), ['fim', 6, undefined, undefined]); assert.deepEqual(oQue('w', 'd4 d5'), ['meu', 0, 'd4', 'e4']);
// Lacunas: soma por posição, ordena pelos pontos perdidos e não conta outra ordem de lances que volta ao repertório
const lg = (cor, sans, res) => ({ cor, sans, res }), lac = x.ul.lacunas([lg('b', 'd4 d5 c4', 'd'), lg('b', 'd4 d5', 'e'), lg('b', 'd4 Nf6', 'v'), lg('b', 'c4 c6', 'd'), lg('b', 'e4 c6 d4 d5 e5 c5', 'd')]);
assert.deepEqual(lac.lista.map(l => [l.san, l.jogos.length, l.perdidos, l.resposta?.san, l.resposta?.n]), [['d4', 3, 1.5, 'd5', 2], ['c4', 1, 1, undefined, undefined]]);
assert.equal(lac.comparadas, 5); assert.deepEqual(lac.sem, []);
const conta = { site: 'lichess', usuario: 'Eu', max: 200, versao: '', partidas: [{ ...jogo('e4 c6'), id: 'li-a', data: 1e12, e: { v: 2, erros: [] } }] };
loja.set('laboratorio-meu-jogo', JSON.stringify(conta));
const nd = (id, t) => JSON.stringify({ id, variant: 'standard', status: 'mate', speed: 'blitz', createdAt: t, moves: 'e4 c6 d4 d5 e5 c5', winner: 'white', players: { white: { user: { id: 'z', name: 'Z' } }, black: { user: { id: 'eu', name: 'Eu' } } } });
const pedidos = [], eventos = [], fetchReal = globalThis.fetch; globalThis.dispatchEvent = e => { eventos.push(e.detail.length); return true; };
globalThis.fetch = async u => { pedidos.push(String(u)); return new Response(`${nd('a', 1e12)}\n${nd('b', 1e12 + 5)}\n`); };
const meuJogo = () => JSON.parse(loja.get('laboratorio-meu-jogo'));
await x.ul.procurarNovas(); assert.match(pedidos[0], /since=999827200000/); assert.deepEqual(meuJogo().partidas.map(g => g.id), ['li-b', 'li-a']); assert.deepEqual(meuJogo().novas, ['li-b']); assert.ok(meuJogo().partidas[1].e, 'a análise antiga continua'); assert.deepEqual(eventos, [2]);
await x.ul.procurarNovas(); assert.equal(pedidos.length, 1, 'não insiste antes de cinco minutos');
loja.delete('laboratorio-busca'); x.p.prefs.buscar = false; await x.ul.procurarNovas(); assert.equal(pedidos.length, 1, 'desligado em Ajustes, não busca'); x.p.prefs.buscar = true;
globalThis.fetch = async () => { throw new TypeError('sem internet'); }; await x.ul.procurarNovas(); assert.equal(meuJogo().partidas.length, 2);
globalThis.fetch = async () => { loja.delete('laboratorio-meu-jogo'); return new Response(nd('c', 1e12 + 9) + '\n'); }; await x.ul.procurarNovas(); assert.equal(loja.has('laboratorio-meu-jogo'), false, 'dados apagados durante a busca não voltam');
// Chess.com: mês a mês, sem repetir, e mês sem partidas não é erro
const ccG = (id, t) => ({ rules: 'chess', uuid: id, url: '#', end_time: t / 1000, time_class: 'blitz', white: { username: 'Eu', rating: 1, result: 'win' }, black: { username: 'z', rating: 1, result: 'resigned' }, pgn: '[A "b"]\n\n1. e4 {[%clk 1]} 1... e5 1-0' });
const agoraT = Date.now(); let nMes = 0; globalThis.fetch = async () => ++nMes === 1 ? new Response('{}', { status: 404 }) : new Response(JSON.stringify({ games: [ccG('q', agoraT - 40 * DIA), ccG('velha', agoraT - 300 * DIA)] }));
const cc = await x.mj.buscarNovas({ site: 'chesscom', usuario: 'Eu', partidas: [{ data: agoraT - 45 * DIA }] }); assert.ok(nMes >= 2 && nMes <= 3); assert.ok(cc.length && cc.every(g => g.id === 'cc-q'));
globalThis.fetch = fetchReal;
const cm = await x.p.gerarCodigo(); await espera(); const apagada = x.minhas()[0].chave; x.tirarMinha(apagada); assert.equal(x.minhas().length, 4);
await x.p.lerCodigo(cm); assert.equal(x.minhas().length, 4, 'um código antigo não traz de volta a linha apagada');
loja.clear(); x = await abrirTudo(); await x.p.lerCodigo(cm); assert.equal(x.minhas().length, 5);
await x.p.lerCodigo(`LAB0:${Buffer.from(JSON.stringify({ minhas: { abc: { n: '<b>', l: 'w', s: 'e4 <img>', q: 9e15 } } })).toString('base64')}`); assert.equal(x.minhas().length, 5, 'lances ilegais não entram');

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

loja.clear(); x = await abrirTudo(); x.salvar([{ nome: 'A', lado: 'b', sans: 'e4 c6 d4 d5 e5 Bf5'.split(' ') }, { nome: 'B', lado: 'b', sans: 'd4 c6 Nf3 d5'.split(' ') }]);
const outraOrdem = x.ul.comparador()({ cor: 'b', sans: 'd4 c6 e4 d5 e5 c5' }); assert.deepEqual([outraOrdem.tipo, outraOrdem.k], ['meu', 5], 'outra ordem que volta ao repertório não é lacuna');
console.log('Revisão espaçada, repertório, anotações, código de progresso, Meu Jogo, PGN em português e rotas: tudo certo.');

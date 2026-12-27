// Confere a sincronização com o servidor de verdade rodando aqui e dois (ou mais) aparelhos simulados.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { abrirServidor, criarBanco } from './servidor-local.mjs';

const DB = criarBanco(), servidor = await abrirServidor(0, { DB }), url = `http://127.0.0.1:${servidor.address().port}`;
const codigo = (await build({ stdin: { contents: "export * as s from './src/sincronia.js'; export * as p from './src/progresso.js';", resolveDir: '.' }, bundle: true, format: 'esm', write: false, define: { __SERVIDOR__: JSON.stringify(url) } })).outputFiles[0].text;
// Cada aparelho tem o seu armazenamento.
async function aparelho(loja = new Map()) {
  const n = `loja${Math.random().toString(36).slice(2)}`; globalThis[n] = { getItem: k => loja.get(k) ?? null, setItem: (k, v) => loja.set(k, v), removeItem: k => loja.delete(k) };
  const x = await import(`data:text/javascript;base64,${Buffer.from(`const localStorage = globalThis.${n};\n${codigo}`).toString('base64')}`); return { ...x, loja };
}
const linhas = () => DB.db.prepare('SELECT * FROM cofres').all();
const igual = (...as) => { const t = as.map(a => a.p.estavel(a.p.exportar())); assert.ok(t.every(x => x === t[0]), 'todos os aparelhos têm o mesmo progresso'); };

const a = await aparelho(), b = await aparelho();
a.p.concluir('italiana/x', true); a.p.anotar('h1', 'segredo do bispo', ''); a.p.mudarRepertorio('italiana/x', true); b.p.concluir('eslava/y', true);
const cod = await a.s.ativar(); assert.match(cod, /^[0-9A-HJKMNP-TV-Z]{28}$/); assert.equal(linhas().length, 1);
// O servidor não vê nada: nem o texto, nem o código, nem a senha
const cru = JSON.stringify(linhas()); for (const t of ['italiana', 'segredo', 'LAB1', cod, cod.slice(0, 10)]) assert.ok(!cru.includes(t), `${t} não pode aparecer no servidor`);
// O código digitado aceita minúsculas, traços e letras parecidas, e percebe erro
await assert.rejects(b.s.entrar('ABC'), /28 letras/); await assert.rejects(b.s.entrar((cod[0] === 'Z' ? 'Y' : 'Z') + cod.slice(1)), /trocada/);
assert.equal(await b.s.lerChave(b.s.emGrupos(cod).toLowerCase().replaceAll('0', 'o').replaceAll('1', 'l')), cod);
await assert.rejects(b.s.entrar(await b.s.novoCodigo()), /Nenhum progresso/); assert.equal(b.s.ativa(), false); assert.equal(linhas().length, 1, 'um código errado não cria cópia');
assert.ok(await b.s.entrar(b.s.emGrupos(cod)) >= 3); assert.ok(b.p.registro('eslava/y') && b.p.registro('italiana/x')); assert.equal(b.p.anotacao('h1'), 'segredo do bispo');
assert.equal(await a.s.sincronizar(), true); igual(a, b);
// Sem novidade, não grava de novo
let rev = linhas()[0].rev; await a.s.sincronizar(); await b.s.sincronizar(); assert.equal(linhas()[0].rev, rev);
// Preferências não viajam; tirar do repertório viaja
b.p.salvarPref('tema', 'azul'); b.p.mudarRepertorio('italiana/x', false); await b.s.sincronizar(); await a.s.sincronizar(); assert.equal(a.p.noRepertorio('italiana/x'), false); assert.equal(a.p.prefs.tema, 'verde');
// Vários aparelhos gravando ao mesmo tempo: ninguém perde nada
const c = await aparelho(), e = await aparelho(); await c.s.entrar(cod); await e.s.entrar(cod); const quatro = [a, b, c, e];
for (let r = 0; r < 3; r++) { quatro.forEach((x, i) => x.p.concluir(`corrida/${r}-${i}`, true)); await Promise.all(quatro.map(x => x.s.sincronizar())); }
for (const x of quatro) await x.s.sincronizar(); for (const x of quatro) await x.s.sincronizar();
igual(...quatro); for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) assert.ok(a.p.registro(`corrida/${r}-${i}`));
// Estudar durante a sincronização não se perde
const andando = a.s.sincronizar(); a.p.concluir('durante/1', true); await andando; await a.s.sincronizar(); await b.s.sincronizar(); assert.ok(b.p.registro('durante/1'));
// Sem internet: o app segue, guarda o aviso e se acerta depois
const fetchReal = globalThis.fetch; globalThis.fetch = async () => { throw new TypeError('rede'); };
b.p.concluir('avião/1', true); assert.equal(await b.s.sincronizar(), false); assert.match(b.s.estado().erro, /Sem conexão/); assert.equal(b.s.ativa(), true);
globalThis.fetch = fetchReal; assert.equal(await b.s.sincronizar(), true); assert.equal(b.s.estado().erro, undefined); await a.s.sincronizar(); assert.ok(a.p.registro('avião/1'));
// Reabrir o app mantém a sincronização
const a2 = await aparelho(a.loja); assert.equal(a2.s.ativa(), true); igual(a2, b);
// Cópia adulterada: o app recusa e não muda nada
const bom = linhas()[0].dado, troca = bom.slice(0, 60) + (bom[60] === 'A' ? 'B' : 'A') + bom.slice(61), antes = b.p.estavel(b.p.exportar());
DB.db.prepare('UPDATE cofres SET dado = ?').run(troca); assert.equal(await b.s.sincronizar(), false); assert.match(b.s.estado().erro, /não pôde ser lida/); assert.equal(b.p.estavel(b.p.exportar()), antes); assert.equal(linhas()[0].dado, troca);
DB.db.prepare('UPDATE cofres SET dado = ?').run(bom);
// Se o servidor perder a cópia, os aparelhos a recriam
DB.db.exec('DELETE FROM cofres'); assert.equal(await b.s.sincronizar(), true); assert.equal(linhas().length, 1);
// Trocar o código: a cópia antiga some, e quem ficou com ele é avisado sem perder o progresso nem recriá-la
assert.equal(await b.s.trocarCodigo(), true); const novo = b.s.estado().codigo; assert.notEqual(novo, cod); assert.equal(linhas().filter(l => l.dado !== null).length, 1);
a.p.concluir('depois/1', true); assert.equal(await a.s.sincronizar(), false); assert.equal(a.s.ativa(), false); assert.match(a.s.estado().erro, /trocado/); assert.ok(a.p.registro('depois/1'));
await assert.rejects(a.s.entrar(cod), /apagada/); await a.s.entrar(novo); await b.s.sincronizar(); igual(a, b);
// Apagar a cópia; desligar só neste aparelho
await b.s.apagarCopia(); assert.equal(linhas().filter(l => l.dado !== null).length, 0); assert.equal(b.s.ativa(), false); assert.ok(b.p.registro('depois/1'));
await a.s.sincronizar(); assert.equal(a.s.ativa(), false); assert.equal(linhas().filter(l => l.dado !== null).length, 0);
// Regras do servidor
const id = 'a'.repeat(43), s1 = 's'.repeat(43), dado = 'x'.repeat(50), h = (t, m) => ({ Authorization: `Bearer ${t}`, ...(m !== undefined && { 'If-Match': String(m) }) });
const p = (o, u = `${url}/v1/${id}`) => fetch(u, o).then(r => r.status), por = (t, m, body = dado) => p({ method: 'PUT', headers: h(t, m), body });
assert.equal(await por(s1, 0), 200); assert.equal(await por(s1, 0), 409); assert.equal(await por(s1, 7), 409); assert.equal(await por(s1), 428); assert.equal(await por(s1, 1), 200);
assert.equal(await por('z'.repeat(43), 2), 403); assert.equal(await p({ headers: h('z'.repeat(43)) }), 403); assert.equal(await p({ method: 'DELETE', headers: h('z'.repeat(43)) }), 403); assert.equal(await p({}), 401);
assert.equal(await por(s1, 2, 'y'.repeat(1e6 + 1)), 413); assert.equal(await por(s1, 2, '<script>'.repeat(9)), 400); assert.equal(await p({ headers: h(s1) }, `${url}/v1/x`), 404); assert.equal(await p({ method: 'OPTIONS' }), 204);
assert.equal(await p({ method: 'POST', headers: h(s1), body: dado }), 405);
// Sem servidor na construção, a sincronização não existe
const sem = (await build({ entryPoints: ['src/sincronia.js'], bundle: true, format: 'esm', write: false })).outputFiles[0].text; assert.equal((await import(`data:text/javascript;base64,${Buffer.from(sem).toString('base64')}`)).disponivel, false);
servidor.close(); console.log('Sincronização: criptografia, junção, gravação simultânea, falta de internet, troca de código e servidor: tudo certo.'); process.exit(0);

// Confere o servidor publicado (servidor/endereco.txt) com aparelhos simulados. Rode depois de publicar o servidor.
// Usa códigos novos, só para o teste, e apaga as cópias no fim. Não entra no npm test: precisa de internet.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { build } from 'esbuild';

const url = process.env.SINCRONIA || fs.readFileSync('servidor/endereco.txt', 'utf8').trim(); assert.match(url, /^https:\/\/[^/]+$/);
const codigo = (await build({ stdin: { contents: "export * as s from './src/sincronia.js'; export * as p from './src/progresso.js';", resolveDir: '.' }, bundle: true, format: 'esm', write: false, define: { __SERVIDOR__: JSON.stringify(url) } })).outputFiles[0].text;
async function aparelho() {
  const loja = new Map(), n = `loja${Math.random().toString(36).slice(2)}`; globalThis[n] = { getItem: k => loja.get(k) ?? null, setItem: (k, v) => loja.set(k, v), removeItem: k => loja.delete(k) };
  return import(`data:text/javascript;base64,${Buffer.from(`const localStorage = globalThis.${n};\n${codigo}`).toString('base64')}`);
}
const igual = (...as) => { const t = as.map(a => a.p.estavel(a.p.exportar())); assert.ok(t.every(x => x === t[0]), 'todos os aparelhos têm o mesmo progresso'); };
const sincronizar = async x => assert.equal(await x.s.sincronizar(), true, x.s.estado().erro);

const a = await aparelho(), b = await aparelho(), c = await aparelho();
try {
  a.p.concluir('italiana/x', true); a.p.anotar('h1', 'segredo do bispo', ''); b.p.concluir('eslava/y', true);
  const cod = await a.s.ativar(); await b.s.entrar(cod); await c.s.entrar(cod); await sincronizar(a); await sincronizar(c); igual(a, b, c); assert.equal(c.p.anotacao('h1'), 'segredo do bispo');
  // Três aparelhos gravando ao mesmo tempo
  const tres = [a, b, c]; tres.forEach((x, i) => x.p.concluir(`corrida/${i}`, true));
  await Promise.all(tres.map(x => x.s.sincronizar())); for (const x of tres) await sincronizar(x); for (const x of tres) await sincronizar(x); igual(...tres); for (let i = 0; i < 3; i++) assert.ok(a.p.registro(`corrida/${i}`));
  // Trocar o código avisa os outros, sem perder nada
  assert.equal(await b.s.trocarCodigo(), true); assert.equal(await a.s.sincronizar(), false); assert.match(a.s.estado().erro, /trocado/); assert.ok(a.p.registro('corrida/2'));
} finally { if (b.s.ativa()) await b.s.apagarCopia(); else if (a.s.ativa()) await a.s.apagarCopia(); }
// Regras, com um endereço sorteado
const sorteio = () => Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url'), id = sorteio(), senha = sorteio(), dado = 'x'.repeat(50);
const p = (method, t, m, body) => fetch(`${url}/v1/${id}`, { method, body, headers: { ...(t && { Authorization: `Bearer ${t}` }), ...(m !== undefined && { 'If-Match': String(m) }) } });
const st = async (...x) => (await p(...x)).status;
assert.equal(await st('GET'), 401); assert.equal(await st('GET', senha), 404); assert.equal(await st('PUT', senha, 0, dado), 200); assert.equal(await st('PUT', senha, 0, dado), 409); assert.equal(await st('PUT', senha, undefined, dado), 428);
assert.equal(await st('GET', sorteio()), 403); assert.equal(await st('DELETE', sorteio()), 403); assert.equal(await st('PUT', senha, 1, '<script>'.repeat(9)), 400); assert.equal(await st('PUT', senha, 1, 'y'.repeat(1e6 + 1)), 413);
const grande = 'z'.repeat(9e5); assert.equal(await st('PUT', senha, 1, grande), 200); assert.equal((await (await p('GET', senha)).json()).dado, grande);
assert.equal((await p('GET', senha)).headers.get('access-control-allow-origin'), '*'); assert.equal((await fetch(`${url}/v1/${id}`, { method: 'OPTIONS' })).status, 204);
assert.equal(await st('DELETE', senha), 200); assert.equal(await st('GET', senha), 410);
console.log('Servidor publicado: junção, gravação simultânea, troca de código, exclusão e regras: tudo certo.'); process.exit(0);

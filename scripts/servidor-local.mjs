// Roda o servidor da sincronização neste computador, com um banco só na memória. Só para testes:
//   node scripts/servidor-local.mjs 8735
import http from 'node:http';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import worker from '../servidor/worker.mjs';

export function criarBanco() {
  const db = new DatabaseSync(':memory:'); db.exec(fs.readFileSync(new URL('../servidor/banco.sql', import.meta.url), 'utf8'));
  // O pedaço da interface do D1 que o servidor usa.
  return { db, prepare: sql => ({ bind: (...v) => ({ first: async () => db.prepare(sql).get(...v) || null, run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...v).changes) } }) }) }) };
}
export function abrirServidor(porta, env = { DB: criarBanco() }) {
  const s = http.createServer(async (q, r) => {
    const partes = []; for await (const p of q) partes.push(p);
    const x = await worker.fetch(new Request(`http://localhost${q.url}`, { method: q.method, headers: q.headers, ...(partes.length && { body: Buffer.concat(partes) }) }), env);
    r.writeHead(x.status, Object.fromEntries(x.headers)); r.end(Buffer.from(await x.arrayBuffer()));
  });
  return new Promise(ok => s.listen(porta, '127.0.0.1', () => ok(s)));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const porta = +process.argv[2] || 8735; await abrirServidor(porta); console.log(`Sincronização local em http://127.0.0.1:${porta}`);
}

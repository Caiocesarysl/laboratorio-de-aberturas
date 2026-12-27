// Servidor da sincronização (Cloudflare Worker + banco D1). Guarda, para cada código, um texto já criptografado no
// aparelho: daqui não dá para saber o que ele diz nem de quem é. A chave nunca chega ao servidor.
//   GET    /v1/<id>  devolve { rev, dado }
//   PUT    /v1/<id>  guarda; If-Match traz a revisão em que o aparelho se baseou (0 cria). 409 se já existe outra mais nova
//   DELETE /v1/<id>  apaga o conteúdo e deixa só a marca, para os outros aparelhos saberem (410) e não o recriarem
const MAXIMO = 1e6;
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, PUT, DELETE', 'Access-Control-Allow-Headers': 'Authorization, If-Match, Content-Type', 'Access-Control-Max-Age': '86400' };
const responder = (status, corpo) => new Response(corpo ? JSON.stringify(corpo) : null, { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const resumo = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, '0')).join('');

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const id = new URL(req.url).pathname.match(/^\/v1\/([A-Za-z0-9_-]{43})$/)?.[1]; if (!id) return responder(404, { erro: 'endereco' });
    const senha = (req.headers.get('Authorization') || '').match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1]; if (!senha) return responder(401, { erro: 'senha' });
    if (!['GET', 'PUT', 'DELETE'].includes(req.method)) return responder(405, { erro: 'metodo' });
    if (env.LIMITE && !(await env.LIMITE.limit({ key: req.headers.get('CF-Connecting-IP') || '' })).success) return responder(429, { erro: 'pausa' });
    const token = await resumo(senha), ler = () => env.DB.prepare('SELECT token, rev, dado FROM cofres WHERE id = ?').bind(id).first();
    const c = await ler(); if (c && c.token !== token) return responder(403, { erro: 'senha' });
    if (c && c.dado === null) return req.method === 'DELETE' ? responder(200, { ok: true }) : responder(410, { erro: 'apagado' });
    if (req.method === 'GET') return c ? responder(200, { rev: c.rev, dado: c.dado }) : responder(404, { erro: 'vazio' });
    if (req.method === 'DELETE') {
      if (c) await env.DB.prepare('UPDATE cofres SET dado = NULL, rev = rev + 1, quando = ? WHERE id = ? AND token = ?').bind(Date.now(), id, token).run();
      return responder(200, { ok: true });
    }
    const base = Number(req.headers.get('If-Match')); if (!req.headers.get('If-Match') || !Number.isInteger(base) || base < 0) return responder(428, { erro: 'revisao' });
    if (Number(req.headers.get('Content-Length')) > MAXIMO) return responder(413, { erro: 'tamanho' });
    const dado = await req.text(); if (dado.length > MAXIMO) return responder(413, { erro: 'tamanho' });
    if (!/^[A-Za-z0-9_-]{40,}$/.test(dado)) return responder(400, { erro: 'formato' });
    // Uma instrução só: se dois aparelhos gravam ao mesmo tempo, um deles não muda nada e recebe 409.
    const r = base === 0
      ? await env.DB.prepare('INSERT INTO cofres (id, token, rev, dado, quando) VALUES (?, ?, 1, ?, ?) ON CONFLICT (id) DO NOTHING').bind(id, token, dado, Date.now()).run()
      : await env.DB.prepare('UPDATE cofres SET dado = ?, rev = rev + 1, quando = ? WHERE id = ? AND token = ? AND rev = ? AND dado IS NOT NULL').bind(dado, Date.now(), id, token, base).run();
    return r.meta.changes ? responder(200, { rev: base + 1 }) : responder(409, { erro: 'mudou' });
  },
};

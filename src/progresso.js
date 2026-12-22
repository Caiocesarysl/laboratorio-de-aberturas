const CHAVE = 'laboratorio-aberturas';
let d; try { d = JSON.parse(localStorage.getItem(CHAVE)); } catch { /* armazenamento indisponível */ }
d = { linhas: {}, prefs: {}, dias: {}, ...d };
export const prefs = { notacao: 'pt', motor: false, tema: 'verde', ...d.prefs };
const gravar = () => { try { localStorage.setItem(CHAVE, JSON.stringify({ linhas: d.linhas, dias: d.dias, prefs })); } catch { /* segue sem gravar */ } };
export const salvarPref = (k, v) => { prefs[k] = v; gravar(); };
const INTERVALOS = [1, 3, 7, 16, 35]; // dias até a próxima revisão
const DIA = 864e5, hoje = () => new Date().setHours(0, 0, 0, 0);
const somarDias = (t, n) => { const x = new Date(t); return x.setDate(x.getDate() + n); };
const chaveDia = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
export const idLinha = (aula, linha) => `${aula.id}/${linha.nome}`;
export const registro = id => d.linhas[id];

// Conclui uma linha, partida ou exercício e devolve em quantos dias ele volta.
// Repetir sem erro antes do dia marcado não adianta a revisão: o que fixa a linha é o intervalo entre as vezes.
export function concluir(id, limpa) {
  const r = d.linhas[id] || { etapa: 0 }, adiantada = r.etapa >= 1 && r.prox >= hoje() + DIA;
  if (!(limpa && adiantada)) {
    r.etapa = limpa ? Math.min(r.etapa + 1, INTERVALOS.length) : Math.max(r.etapa - 1, 0);
    r.prox = somarDias(hoje(), limpa ? INTERVALOS[r.etapa - 1] : 1);
  }
  r.ult = Date.now(); d.linhas[id] = r;
  const k = chaveDia(Date.now()); d.dias[k] = (d.dias[k] || 0) + 1;
  gravar(); return faltam(id);
}
export const faltam = id => Math.round((d.linhas[id].prox - hoje()) / DIA);
export const vencida = id => d.linhas[id] && d.linhas[id].prox < hoje() + DIA;
export const dominada = id => (d.linhas[id]?.etapa || 0) >= 3;
export const emDias = n => n <= 0 ? 'hoje' : n === 1 ? 'amanhã' : `em ${n} dias`;
// Situação de uma linha em palavras curtas, para o roteiro e o catálogo.
export function situacao(id) {
  const r = d.linhas[id]; if (!r?.prox) return '';
  return vencida(id) ? 'revisar hoje' : `${dominada(id) ? 'dominada, ' : ''}volta ${emDias(faltam(id))}`;
}
// Partidas históricas: guarda o melhor aproveitamento no "adivinhe o lance" (0 a 100).
export const idPartida = p => `partida/${p.id}`;
export function marcarPartida(id, pct) {
  const r = d.linhas[id] || { etapa: 0 }; r.melhor = Math.max(r.melhor || 0, pct); d.linhas[id] = r; gravar();
}

// ---------- Dias de estudo ----------
// Os últimos n dias, do mais antigo para hoje, com quantas revisões foram concluídas em cada um.
export const ultimosDias = n => Array.from({ length: n }, (_, i) => { const t = somarDias(hoje(), i - n + 1); return { t, feitas: d.dias[chaveDia(t)] || 0 }; });
// Dias seguidos de estudo; hoje ainda sem estudo não quebra a sequência.
export function sequencia() {
  let n = 0, t = d.dias[chaveDia(hoje())] ? hoje() : somarDias(hoje(), -1);
  while (d.dias[chaveDia(t)]) { n++; t = somarDias(t, -1); }
  return n;
}

// ---------- Levar o progresso para outro aparelho ----------
// O código é o progresso compactado em texto: dá para mandar por mensagem e colar no outro aparelho.
const deBase64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const paraBase64 = b => { let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s); };
const passar = async (bytes, fluxo) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(fluxo)).arrayBuffer());
export async function gerarCodigo() {
  const bytes = new TextEncoder().encode(JSON.stringify({ linhas: d.linhas, dias: d.dias }));
  try { return `LAB1:${paraBase64(await passar(bytes, new CompressionStream('deflate-raw')))}`; } catch { return `LAB0:${paraBase64(bytes)}`; } // navegador antigo: vai sem compactar
}
const recente = (a, b) => (a.ult || 0) - (b.ult || 0) || (a.prox || 0) - (b.prox || 0);
// Junta com o que já existe aqui: em cada item vale o estudo mais recente, e nada é apagado.
export async function lerCodigo(texto) {
  const m = texto.replace(/\s+/g, '').match(/LAB([01]):([A-Za-z0-9+/=]+)/); if (!m) throw new Error('Isso não parece um código de progresso. Ele começa com LAB1: e precisa ser colado inteiro.');
  let x; try { let b = deBase64(m[2]); if (m[1] === '1') b = await passar(b, new DecompressionStream('deflate-raw')); x = JSON.parse(new TextDecoder().decode(b)); }
  catch { throw new Error('O código está incompleto ou foi alterado. Copie de novo no outro aparelho.'); }
  let novos = 0;
  for (const [id, r] of Object.entries(x.linhas || {})) {
    if (!r || typeof r !== 'object' || !Number.isFinite(r.etapa)) continue;
    const meu = d.linhas[id], fica = !meu || recente(r, meu) > 0 ? r : meu, melhor = Math.max(r.melhor ?? -1, meu?.melhor ?? -1);
    if (fica === r) novos++;
    d.linhas[id] = { etapa: Math.max(0, Math.min(INTERVALOS.length, Math.floor(fica.etapa))), ...(Number.isFinite(fica.prox) && { prox: fica.prox }), ...(Number.isFinite(fica.ult) && { ult: fica.ult }), ...(melhor >= 0 && { melhor }) };
  }
  for (const [k, n] of Object.entries(x.dias || {})) if (/^\d{4}-\d\d-\d\d$/.test(k) && Number.isFinite(n)) d.dias[k] = Math.max(d.dias[k] || 0, n);
  gravar(); return { novos, total: Object.keys(x.linhas || {}).length };
}

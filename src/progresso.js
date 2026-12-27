import { Chess } from 'chess.js';
const CHAVE = 'laboratorio-aberturas';
let d; try { d = JSON.parse(localStorage.getItem(CHAVE)); } catch { /* armazenamento indisponível */ }
d = { linhas: {}, prefs: {}, dias: {}, rep: {}, notas: {}, minhas: {}, ...d };
export const prefs = { notacao: 'pt', motor: false, tema: 'verde', ...d.prefs };
// A sincronização pede para saber quando algo de estudo muda (as preferências ficam em cada aparelho).
let avisar = () => {}; export const aoEstudar = f => { avisar = f; };
const mudou = () => { const ok = gravar(); avisar(); return ok; };
const gravar = () => { try { localStorage.setItem(CHAVE, JSON.stringify({ linhas: d.linhas, dias: d.dias, rep: d.rep, notas: d.notas, minhas: d.minhas, prefs })); return true; } catch { return false; /* segue sem gravar */ } };
export const salvarPref = (k, v) => { prefs[k] = v; gravar(); };
const INTERVALOS = [1, 3, 7, 16, 35]; // dias até a próxima revisão
const DIA = 864e5, hoje = () => new Date().setHours(0, 0, 0, 0);
const somarDias = (t, n) => { const x = new Date(t); return x.setDate(x.getDate() + n); };
const chaveDia = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
export const idLinha = (aula, linha) => linha.chave ? `minha/${linha.chave}` : `${aula.id}/${linha.nome}`;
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
  mudou(); return faltam(id);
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
  const r = d.linhas[id] || { etapa: 0 }; r.melhor = Math.max(r.melhor || 0, pct); d.linhas[id] = r; mudou();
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

// ---------- Meu repertório ----------
// As linhas que você escolheu jogar. Tirar uma linha fica registrado, para a escolha valer também no outro aparelho.
export const noRepertorio = id => id.startsWith('minha/') ? !!d.minhas[id.slice(6)]?.s : !!d.rep[id]?.s;
export function mudarRepertorio(ids, on) {
  const q = Date.now(); for (const id of [ids].flat()) if (noRepertorio(id) !== on) d.rep[id] = { s: on ? 1 : 0, q };
  mudou();
}

// ---------- Suas linhas ----------
// Linhas montadas por você: chave -> { n: nome, l: lado, s: lances, q: quando }. Apagar deixa só a data, para a escolha
// valer também no outro aparelho.
let listaMinhas = null;
export const linhasGuardadas = () => listaMinhas ||= Object.entries(d.minhas).filter(([, r]) => r.s);
export function guardarLinhas(novas, tirar = []) {
  const q = Date.now(), antes = d.minhas; d.minhas = { ...antes };
  for (const k of tirar) d.minhas[k] = { q };
  for (const [k, r] of novas) d.minhas[k] = { ...r, q };
  listaMinhas = null; if (mudou()) return true;
  d.minhas = antes; listaMinhas = null; return false; // sem espaço: não finge que guardou
}
export const apagarLinha = k => guardarLinhas([], [k]);
// Uma linha vinda de um código só entra se todos os lances forem legais.
function linhaValida(r) {
  if (typeof r.s !== 'string' || typeof r.n !== 'string' || !/^[wb]$/.test(r.l)) return null;
  const j = new Chess(); try { const s = r.s.split(' ').slice(0, 300).map(x => j.move(x).san).join(' '); return { n: r.n.slice(0, 120), l: r.l, s }; } catch { return null; }
}

// ---------- Anotações ----------
// Um texto por posição (a chave é o identificador dela), com o caminho para abri-la de novo no laboratório.
const MAX_NOTA = 2000;
export const anotacao = h => d.notas[h]?.t || '';
// juntar: guarda só na memória, para gravar muitas de uma vez; anotar(null) grava.
export function anotar(h, t, c, juntar) { if (h === null) return mudou(); if (t.trim() || d.notas[h]) d.notas[h] = { t: t.trim() ? t.slice(0, MAX_NOTA) : '', q: Date.now(), c }; if (!juntar) mudou(); }
export const anotacoes = () => Object.entries(d.notas).filter(([, x]) => x.t).map(([h, x]) => ({ h, ...x })).sort((a, b) => b.q - a.q);

// ---------- Levar o progresso para outro aparelho ----------
// O código é o progresso compactado em texto: dá para mandar por mensagem e colar no outro aparelho.
const deBase64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const paraBase64 = b => { let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s); };
const passar = async (bytes, fluxo) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(fluxo)).arrayBuffer());
export const exportar = () => ({ linhas: d.linhas, dias: d.dias, rep: d.rep, notas: d.notas, minhas: d.minhas });
// O mesmo progresso dá sempre o mesmo texto, seja qual for a ordem em que foi estudado: serve para comparar dois.
export const estavel = x => x && typeof x === 'object' ? `{${Object.keys(x).sort().map(k => `${JSON.stringify(k)}:${estavel(x[k])}`).join(',')}}` : JSON.stringify(x);
export async function gerarCodigo() {
  const bytes = new TextEncoder().encode(JSON.stringify(exportar()));
  try { return `LAB1:${paraBase64(await passar(bytes, new CompressionStream('deflate-raw')))}`; } catch { return `LAB0:${paraBase64(bytes)}`; } // navegador antigo: vai sem compactar
}
const recente = (a, b) => (a.ult || 0) - (b.ult || 0) || (a.prox || 0) - (b.prox || 0);
export async function decodificar(texto) {
  const m = texto.replace(/\s+/g, '').match(/LAB([01]):([A-Za-z0-9+/=]+)/); if (!m) throw new Error('Isso não parece um código de progresso. Ele começa com LAB1: e precisa ser colado inteiro.');
  try { let b = deBase64(m[2]); if (m[1] === '1') b = await passar(b, new DecompressionStream('deflate-raw')); return JSON.parse(new TextDecoder().decode(b)); }
  catch { throw new Error('O código está incompleto ou foi alterado. Copie de novo no outro aparelho.'); }
}
export async function lerCodigo(texto) { const r = juntarDados(await decodificar(texto)); avisar(); return r; }
// Junta com o que já existe aqui: em cada item vale o estudo mais recente, e nada é apagado.
export function juntarDados(x) {
  let novos = 0;
  for (const [id, r] of Object.entries(x.linhas || {})) {
    if (!r || typeof r !== 'object' || !Number.isFinite(r.etapa)) continue;
    const meu = d.linhas[id], fica = !meu || recente(r, meu) > 0 ? r : meu, melhor = Math.max(r.melhor ?? -1, meu?.melhor ?? -1);
    if (fica === r) novos++;
    d.linhas[id] = { etapa: Math.max(0, Math.min(INTERVALOS.length, Math.floor(fica.etapa))), ...(Number.isFinite(fica.prox) && { prox: fica.prox }), ...(Number.isFinite(fica.ult) && { ult: fica.ult }), ...(melhor >= 0 && { melhor }) };
  }
  for (const [k, n] of Object.entries(x.dias || {})) if (/^\d{4}-\d\d-\d\d$/.test(k) && Number.isFinite(n)) d.dias[k] = Math.max(d.dias[k] || 0, n);
  // Repertório e anotações: em cada linha ou posição vale a escolha mais recente.
  for (const [id, r] of Object.entries(x.rep || {})) if (Number.isFinite(r?.q) && r.q > (d.rep[id]?.q || 0)) { if (noRepertorio(id) !== !!r.s) novos++; d.rep[id] = { s: r.s ? 1 : 0, q: r.q }; }
  for (const [h, r] of Object.entries(x.notas || {})) {
    if (typeof r?.t !== 'string' || !Number.isFinite(r.q) || r.q <= (d.notas[h]?.q || 0)) continue;
    if (anotacao(h) !== r.t) novos++; d.notas[h] = { t: r.t.slice(0, MAX_NOTA), q: r.q, c: /^(fen:)?[\w~-]*$/.test(r.c || '') ? r.c || '' : '' };
  }
  for (const [k, r] of Object.entries(x.minhas || {})) {
    if (!/^[0-9a-z]+$/.test(k) || !Number.isFinite(r?.q) || r.q <= (d.minhas[k]?.q || 0)) continue;
    const v = r.s ? linhaValida(r) : {}; if (!v) continue;
    if (!!v.s !== !!d.minhas[k]?.s) novos++; d.minhas[k] = { ...v, q: r.q };
  }
  listaMinhas = null; gravar(); return { novos, total: Object.keys(x.linhas || {}).length };
}

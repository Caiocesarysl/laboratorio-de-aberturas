// Sincronização entre aparelhos. O progresso é criptografado aqui, com uma chave que nasce do código secreto e nunca sai
// do aparelho; o servidor guarda só o texto embaralhado. Cada aparelho junta o que veio com o que tem (nada é apagado) e
// devolve a soma.
import { exportar, decodificar, juntarDados, gerarCodigo, estavel, aoEstudar } from './progresso.js';

/* global __SERVIDOR__ */
const SERVIDOR = typeof __SERVIDOR__ === 'string' ? __SERVIDOR__.replace(/\/+$/, '') : '';
// Sem servidor definido na construção do app, nada disto aparece.
export const disponivel = !!SERVIDOR && !!globalThis.crypto?.subtle;
const CHAVE = 'laboratorio-sincronia', ESPERA = 5000, PAUSA = 6e4;

// ---------- Guardado neste aparelho: { codigo, ult, erro } ----------
export const estado = () => { try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch { return {}; } };
function anotarEstado(e) { try { localStorage.setItem(CHAVE, JSON.stringify(e)); } catch { /* sem espaço */ } globalThis.dispatchEvent?.(new CustomEvent('sincronia', { detail: e })); }
export const ativa = () => disponivel && !!estado().codigo;

// ---------- O código ----------
// 26 letras e números sorteados (130 bits) e 2 de conferência, sem I, L, O e U, que se confundem.
const ALFA = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', enc = new TextEncoder();
async function conferencia(s) { const h = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s))); return ALFA[h[0] & 31] + ALFA[h[1] & 31]; }
export async function novoCodigo() { const s = [...crypto.getRandomValues(new Uint8Array(26))].map(b => ALFA[b & 31]).join(''); return s + await conferencia(s); }
export const emGrupos = c => c.match(/.{1,4}/g).join('-');
export async function lerChave(texto) {
  const s = texto.toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (s.length !== 28) throw new Error(`O código tem 28 letras e números. Aqui ${s.length === 1 ? 'há 1' : `há ${s.length}`}.`);
  if (await conferencia(s.slice(0, 26)) !== s.slice(26)) throw new Error('Alguma letra do código está trocada. Confira no outro aparelho.');
  return s;
}

// ---------- Criptografia ----------
const paraTexto = b => { let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const deTexto = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function abrirCofre(codigo) {
  const base = await crypto.subtle.importKey('raw', enc.encode(codigo), 'HKDF', false, ['deriveBits', 'deriveKey']);
  const de = info => ({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode('laboratorio-de-aberturas/v1'), info: enc.encode(info) });
  const [id, senha] = await Promise.all(['endereco', 'senha'].map(async i => paraTexto(new Uint8Array(await crypto.subtle.deriveBits(de(i), base, 256)))));
  const chave = await crypto.subtle.deriveKey(de('chave'), base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']), junto = enc.encode(id);
  return {
    id, senha,
    async fechar(t) { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: junto }, chave, enc.encode(t))), b = new Uint8Array(12 + c.length); b.set(iv); b.set(c, 12); return paraTexto(b); },
    async abrir(t) { const b = deTexto(t); return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12), additionalData: junto }, chave, b.slice(12))); },
  };
}

// ---------- Conversa com o servidor ----------
class Falha extends Error { constructor(tipo, texto) { super(texto); this.tipo = tipo; } }
async function pedir(cofre, method, { rev, body } = {}) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 20000); let r;
  try {
    r = await fetch(`${SERVIDOR}/v1/${cofre.id}`, { method, body, signal: c.signal, headers: { Authorization: `Bearer ${cofre.senha}`, ...(rev !== undefined && { 'If-Match': String(rev) }) } });
    if (r.ok) return await r.json();
  } catch { throw new Falha('rede', 'Sem conexão com a sincronização agora. O app tenta de novo sozinho.'); } finally { clearTimeout(t); }
  if (r.status === 404) return null;
  if (r.status === 409) throw new Falha('mudou', 'Outro aparelho está gravando agora. O app tenta de novo sozinho.');
  if (r.status === 410) throw new Falha('apagado', 'A cópia da internet foi apagada ou o código foi trocado em outro aparelho. O progresso daqui continua guardado.');
  if (r.status === 413) throw new Falha('tamanho', 'Seu progresso passou do tamanho que a sincronização aceita. Ele continua guardado aqui.');
  throw new Falha('servidor', 'A sincronização está fora do ar. O app tenta de novo mais tarde.');
}

// Busca, junta e devolve a soma. Se outro aparelho gravou no meio do caminho, começa de novo com o que ele gravou.
async function trocar(codigo, { existente = false, vale = () => true } = {}) {
  const cofre = await abrirCofre(codigo); let novos = 0;
  for (let vez = 0; ; vez++) {
    const la = await pedir(cofre, 'GET'); if (!vale()) return null;
    if (!la && existente) throw new Falha('vazio', 'Nenhum progresso guardado com esse código. Confira o código no outro aparelho.');
    let deLa = '';
    if (la) {
      let x; try { x = await decodificar(await cofre.abrir(la.dado)); } catch { throw new Falha('leitura', 'A cópia da internet não pôde ser lida. Nada foi mudado aqui.'); }
      if (!vale()) return null;
      deLa = estavel(x); novos += juntarDados(x).novos;
    }
    if (la && deLa === estavel(exportar())) return novos;
    const dado = await cofre.fechar(await gerarCodigo()); if (!vale()) return null;
    try { await pedir(cofre, 'PUT', { rev: la ? la.rev : 0, body: dado }); return novos; }
    catch (e) { if (e.tipo !== 'mudou' || vez >= 4) throw e; await new Promise(ok => setTimeout(ok, 200 + Math.random() * 600)); }
  }
}

let correndo = null, sujo = false, relogio = 0;
const agendar = () => { clearTimeout(relogio); relogio = setTimeout(sincronizar, ESPERA); };
// Sincroniza e guarda o resultado. Nunca atrapalha o app: sem internet, só anota o aviso que aparece em Ajustes.
export function sincronizar() {
  if (!ativa()) return Promise.resolve(false);
  if (correndo) { sujo = true; return correndo; }
  clearTimeout(relogio); const { codigo, ult } = estado(), vale = () => estado().codigo === codigo;
  correndo = (async () => {
    try {
      const novos = await trocar(codigo, { vale }); if (novos === null || !vale()) return false;
      anotarEstado({ codigo, ult: Date.now() }); if (novos) globalThis.dispatchEvent?.(new CustomEvent('progresso-novo', { detail: novos })); return true;
    } catch (e) {
      if (!vale()) return false;
      anotarEstado(e.tipo === 'apagado' ? { erro: e.message } : { codigo, ult, erro: e.message || 'Não foi possível sincronizar.' }); return false;
    } finally { correndo = null; if (sujo) { sujo = false; agendar(); } }
  })();
  return correndo;
}

// ---------- Botões de Ajustes ----------
export async function ativar() { const codigo = await novoCodigo(); await trocar(codigo); anotarEstado({ codigo, ult: Date.now() }); return codigo; }
export async function entrar(texto) { const codigo = await lerChave(texto), novos = await trocar(codigo, { existente: true }); anotarEstado({ codigo, ult: Date.now() }); return novos; }
export const desligar = () => anotarEstado({});
export async function apagarCopia() { const { codigo } = estado(); await pedir(await abrirCofre(codigo), 'DELETE'); if (estado().codigo === codigo) anotarEstado({}); }
// O código novo só passa a valer depois de guardado; aí a cópia antiga é apagada. Junta antes o que os outros gravaram.
export async function trocarCodigo() {
  const { codigo: velho } = estado(); await trocar(velho); const novo = await novoCodigo(); await trocar(novo); anotarEstado({ codigo: novo, ult: Date.now() });
  try { await pedir(await abrirCofre(velho), 'DELETE'); return true; } catch { return false; }
}

// Ao abrir, ao voltar para o app ou à internet, e pouco depois de cada estudo.
export function iniciar() {
  if (!disponivel) return;
  aoEstudar(() => { if (ativa()) agendar(); });
  setTimeout(sincronizar, 600);
  addEventListener('online', () => sincronizar());
  document.addEventListener('visibilitychange', () => { if (document.hidden ? relogio : Date.now() - (estado().ult || 0) > PAUSA) sincronizar(); });
}

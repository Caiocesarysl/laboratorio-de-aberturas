import { Chess } from 'chess.js';
// Stockfish roda num Worker criado a partir do próprio HTML, então funciona sem internet e sem servidor.
let w, pronto = false, ocupado = false, atual = null, fila = null, linhas = [], aviso = () => {};
const txt = id => document.getElementById(id).textContent;
// O código do motor vira um endereço local uma vez só; cada Worker é um motor independente.
let url;
export function criarWorker() {
  if (!url) {
    const prel = `const _b=Uint8Array.from(atob("${txt('motor-wasm')}"),c=>c.charCodeAt(0));self.fetch=async()=>new Response(_b,{headers:{"Content-Type":"application/wasm"}});\n`;
    url = URL.createObjectURL(new Blob([prel, Uint8Array.from(atob(txt('motor-js')), c => c.charCodeAt(0))], { type: 'text/javascript' }));
  }
  return new Worker(`${url}#motor.wasm`);
}
function ligar() {
  w = criarWorker();
  w.onerror = e => aviso({ erro: 'O motor de análise não conseguiu iniciar neste navegador.', detalhe: e.message });
  w.onmessage = e => ler(String(e.data));
  w.postMessage('uci'); w.postMessage('setoption name MultiPV value 3'); w.postMessage('isready');
}
function ler(s) {
  if (s === 'readyok') { pronto = true; rodar(); return; }
  if (s.startsWith('bestmove')) { ocupado = false; if (!fila && atual && linhas[0]) aviso({ fen: atual, linhas: linhas.filter(Boolean), final: true }); rodar(); return; }
  const m = s.match(/depth (\d+) .*?multipv (\d+) score (cp|mate) (-?\d+).* pv (.+)/);
  if (!m || fila || !atual || /bound/.test(s)) return;
  const vira = atual.split(' ')[1] === 'b' ? -1 : 1;
  linhas[m[2] - 1] = { tipo: m[3], v: m[4] * vira, pv: m[5].split(' '), prof: +m[1] };
  if (+m[1] >= 6) aviso({ fen: atual, linhas: linhas.filter(Boolean) });
}
function rodar() {
  if (!pronto || ocupado || !fila) return;
  atual = fila; fila = null; linhas = []; ocupado = true;
  w.postMessage(`position fen ${atual}`); w.postMessage('go depth 20');
}
export function analisar(fen, cb) {
  aviso = cb; if (!w) ligar();
  if (new Chess(fen).isGameOver()) { parar(); cb({ fen, linhas: [], fim: true }); return; }
  fila = fen; if (ocupado) w.postMessage('stop'); rodar();
}
export function parar() { fila = null; atual = null; if (ocupado) w.postMessage('stop'); }
export const rotulo = l => l.tipo === 'mate' ? `M${Math.abs(l.v)}` : `${l.v > 0 ? '+' : l.v < 0 ? '−' : ''}${Math.abs(l.v / 100).toFixed(1).replace('.', ',')}`;
export const fracao = l => l.tipo === 'mate' ? (l.v > 0 ? 1 : 0) : 1 / (1 + Math.exp(-l.v / 270));
export function pvSan(fen, pv, n = 7) { const j = new Chess(fen), r = []; for (const u of pv.slice(0, n)) { try { r.push(j.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san); } catch { break; } } return r; }
// A avaliação em palavras, do ponto de vista das Brancas (v positivo) ou das Negras.
export function veredito(l) {
  const lado = l.v > 0 ? 'Brancas' : 'Negras';
  if (l.tipo === 'mate') return `${lado} dão mate em ${Math.abs(l.v)}`;
  const a = Math.abs(l.v);
  return a < 35 ? 'Posição igual' : a < 100 ? `${lado} um pouco melhores` : a < 250 ? `${lado} melhores` : `${lado} ganhando`;
}

// Ao abrir o app: busca as partidas jogadas desde a última vez e diz onde cada uma saiu do seu repertório.
import { Chess } from 'chess.js';
import { hashPos } from './hash.mjs';
import { prefs } from './progresso.js';
import { repertorio } from './repertorio.js';
import { carregar, guardarCabendo, buscarNovas, acrescentar } from './meujogo.js';

const CHAVE = 'laboratorio-busca', PAUSA = 5 * 6e4;
let buscando = false;
// Procura no máximo uma vez a cada cinco minutos e fica em silêncio quando não dá certo: sem internet, o app segue igual.
export async function procurarNovas() {
  if (buscando || prefs.buscar === false || navigator.onLine === false) return;
  const d = carregar(); if (!d?.partidas?.length) return;
  let ult = 0; try { ult = +localStorage.getItem(CHAVE) || 0; } catch { /* sem armazenamento */ }
  if (Math.abs(Date.now() - ult) < PAUSA) return;
  buscando = true;
  try {
    const lista = await buscarNovas(d);
    try { localStorage.setItem(CHAVE, Date.now()); } catch { /* sem espaço */ }
    // Lê de novo: enquanto a busca corria, a conta pode ter sido trocada ou apagada, ou uma análise pode ter sido guardada.
    const agora = carregar(); if (!agora || agora.site !== d.site || agora.usuario !== d.usuario) return;
    if (acrescentar(agora, lista) && guardarCabendo(agora)) dispatchEvent(new CustomEvent('partidas-novas', { detail: lista }));
  } catch { /* tenta de novo na próxima abertura */ } finally { buscando = false; }
}

// Posição -> lance -> linha, só com as linhas que você escolheu jogar daquela cor.
function arvoreDe(cor) {
  const m = new Map();
  for (const l of repertorio(cor)) l.lances.forEach((x, i) => { const h = l.h[i]; if (!m.has(h)) m.set(h, new Map()); if (!m.get(h).has(x.san)) m.get(h).set(x.san, { l, i }); });
  return m;
}
// Devolve uma função que diz, para cada partida, quem saiu primeiro do repertório: 'meu', 'adv' ou 'fim' (seguiu a linha
// até acabar). null quando não há linhas dessa cor.
export function comparador() {
  const arv = {};
  return g => {
    const a = arv[g.cor] ||= arvoreDe(g.cor); if (!a.size) return null;
    const j = new Chess(), ucis = [], sans = g.sans.split(' '); let ultima = null, k = 0;
    for (; k < sans.length; k++) {
      const fen = j.fen(), no = a.get(hashPos(fen)); if (!no) break;
      let m; try { m = j.move(sans[k]); } catch { break; }
      ucis.push(m.lan);
      if (!no.has(m.san)) return { tipo: (k % 2 === 0) === (g.cor === 'w') ? 'meu' : 'adv', k, fen, depois: j.fen(), san: m.san, ucis, esperado: [...no].map(([san, x]) => ({ san, ...x })) };
      ultima = no.get(m.san);
    }
    return { tipo: 'fim', k, fen: j.fen(), depois: j.fen(), ucis, linha: ultima?.l };
  };
}

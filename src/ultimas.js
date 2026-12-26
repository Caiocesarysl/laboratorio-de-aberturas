// Ao abrir o app: busca as partidas jogadas desde a última vez e diz onde cada uma saiu do seu repertório.
import { Chess } from 'chess.js';
import { hashPos } from './hash.mjs';
import { prefs } from './progresso.js';
import { repertorio } from './repertorio.js';
import { carregar, guardarCabendo, buscarNovas, acrescentar, placar } from './meujogo.js';
import { aulas } from './livro.js';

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
// As partidas começam parecidas: cada posição é calculada uma vez só e serve para todas.
const raiz = (fen => ({ fen, h: hashPos(fen), filhos: new Map() }))(new Chess().fen());
function seguir(no, san) {
  if (no.filhos.has(san)) return no.filhos.get(san);
  let x = null; try { const j = new Chess(no.fen), m = j.move(san), fen = j.fen(); x = { fen, h: hashPos(fen), san: m.san, lan: m.lan, filhos: new Map() }; } catch { /* lance ilegível */ }
  no.filhos.set(san, x); return x;
}
// Devolve uma função que diz, para cada partida, quem saiu primeiro do repertório: 'meu', 'adv' ou 'fim' (seguiu a linha
// até acabar). null quando não há linhas dessa cor. Outra ordem de lances que volta a uma posição sua não conta como saída.
export function comparador() {
  const arv = {};
  return g => {
    const a = arv[g.cor] ||= arvoreDe(g.cor); if (!a.size) return null;
    const ucis = [], sans = g.sans.split(' '); let ultima = null, k = 0, no = raiz;
    for (; k < sans.length; k++) {
      const tem = a.get(no.h); if (!tem) break;
      const x = seguir(no, sans[k]); if (!x) break;
      ucis.push(x.lan);
      if (tem.has(x.san)) ultima = tem.get(x.san);
      else if (!a.has(x.h)) return { tipo: (k % 2 === 0) === (g.cor === 'w') ? 'meu' : 'adv', k, fen: no.fen, depois: x.fen, h: x.h, san: x.san, ucis, esperado: [...tem].map(([san, y]) => ({ san, ...y })) };
      no = x;
    }
    return { tipo: 'fim', k, fen: no.fen, depois: no.fen, ucis, linha: ultima?.l };
  };
}

// Aulas que respondem a uma posição: as linhas da cor pedida que passam por ela e ainda têm um lance seu. Uma por aula.
let indice;
function aulasQueRespondem(h, cor) {
  if (!indice) { indice = new Map(); for (const a of aulas) for (const l of a.linhas) l.lances.forEach((_, i) => { const k = `${l.lado}${l.h[i]}`, v = indice.get(k) || []; if (!v.some(y => y.l.aula === a)) indice.set(k, [...v, { l, i }]); }); }
  return indice.get(`${cor}${h}`) || [];
}
// Lances dos adversários sem resposta no repertório, do que mais custou pontos ao que menos custou. A mesma posição
// alcançada por ordens diferentes conta junto.
export function lacunas(lista) {
  const comparar = comparador(), m = new Map(), sem = { w: 0, b: 0 }; let comparadas = 0;
  for (const g of lista) {
    const s = comparar(g); if (!s) { sem[g.cor]++; continue; } comparadas++;
    if (s.tipo !== 'adv') continue;
    const k = `${g.cor}${s.h}`; if (!m.has(k)) m.set(k, { ...s, cor: g.cor, jogos: [], respostas: new Map() });
    const x = m.get(k), r = g.sans.split(' ', s.k + 2)[s.k + 1]; x.jogos.push(g); if (r) x.respostas.set(r, (x.respostas.get(r) || 0) + 1);
  }
  const media = c => placar(lista.filter(g => g.cor === c)).pct;
  return {
    comparadas, sem: ['w', 'b'].filter(c => sem[c]).map(cor => ({ cor, n: sem[cor] })), media: { w: media('w'), b: media('b') },
    lista: [...m.values()].map(x => {
      const p = placar(x.jogos), [san, n] = [...x.respostas].sort((a, b) => b[1] - a[1])[0] || [];
      return { ...x, placar: p, perdidos: p.d + p.e / 2, resposta: n > 1 ? { san, n } : null, aulas: aulasQueRespondem(x.h, x.cor) };
    }).sort((a, b) => b.perdidos - a.perdidos || b.jogos.length - a.jogos.length),
  };
}

// Lê um PGN com variantes (um repertório, um estudo do Lichess) e devolve cada caminho até o fim como uma linha.
import { Chess } from 'chess.js';

const INICIAL = new Chess().fen();
const PT = { C: 'N', D: 'Q', T: 'R', R: 'K', B: 'B' };
const ingles = s => s.replace(/^[CDTRB](?=[a-h]?[1-8]?x?[a-h][1-8])/, p => PT[p]).replace(/=([CDTB])/, (_, p) => `=${PT[p]}`);
const LANCE = /^(?:[NBRQKCDT]?[a-h]?[1-8]?x?[a-h][1-8](?:=?[NBRQCDT])?|[O0]-[O0](?:-[O0])?)[+#]*/;

// Separa o texto em partidas: cabeçalhos seguidos de comentários, parênteses e lances.
function separar(t) {
  const jogos = []; let g = null;
  const novo = () => { g = { cab: {}, itens: [] }; jogos.push(g); };
  const re = /\[\s*(\w+)\s+"((?:[^"\\]|\\.)*)"\s*\]|\{([^}]*)\}|;([^\n]*)|([()])|\$\d+|(1-0|0-1|1\/2-1\/2|\*)(?=\s|$|\))|([^\s(){};]+)/g;
  for (const m of t.replace(/^\uFEFF/, '').matchAll(re)) {
    if (m[1]) { if (!g || g.itens.length || g.fim) novo(); g.cab[m[1]] = m[2].replace(/\\(.)/g, '$1'); continue; }
    if (!g || g.fim && !m[6]) novo();
    const com = m[3] ?? m[4];
    if (com !== undefined) { const c = com.replace(/\[%[^\]]*\]/g, '').replace(/\s+/g, ' ').trim(); if (c) g.itens.push({ c }); }
    else if (m[5]) g.itens.push({ p: m[5] });
    else if (m[6]) g.fim = true;
    else if (m[7]) { const s = m[7].replace(/^\d+\.*(?:…)?/, '').replace(/^\.+/, ''); if (!s || /^[!?]+$/.test(s)) continue; g.itens.push({ s }); }
  }
  return jogos.filter(x => x.itens.some(y => y.s));
}

// Monta a árvore de uma partida. Um lance ilegal invalida a partida inteira: melhor avisar do que treinar uma linha errada.
function arvore(itens, traduz) {
  const raiz = { fen: INICIAL, filhos: [], pai: null }, pilha = []; let no = raiz;
  for (const x of itens) {
    if (x.p === '(') { if (!no.pai) throw new Error('parênteses fora do lugar'); pilha.push(no); no = no.pai; }
    else if (x.p === ')') { if (!pilha.length) throw new Error('parênteses fora do lugar'); no = pilha.pop(); }
    else if (x.c) { if (no.pai) no.c = no.c ? `${no.c} ${x.c}` : x.c; }
    else {
      const bruto = x.s.match(LANCE)?.[0]; if (!bruto) throw new Error(x.s);
      const s = (traduz ? ingles(bruto) : bruto).replace(/0/g, 'O'), j = new Chess(no.fen); let m; try { m = j.move(s); } catch { throw new Error(x.s); }
      let f = no.filhos.find(y => y.san === m.san); if (!f) { f = { san: m.san, uci: m.lan, fen: j.fen(), filhos: [], pai: no }; no.filhos.push(f); }
      no = f;
    }
  }
  if (pilha.length) throw new Error('falta fechar um parêntese');
  return raiz;
}

// lado: de quem é o repertório. Cada linha termina no último lance desse lado, porque depois dele não há o que treinar.
// Devolve as linhas, os comentários por posição e o que ficou de fora.
export function lerVariantes(t, lado) {
  const linhas = [], notas = new Map(), falhas = []; let outraPosicao = 0;
  separar(t).forEach((g, n) => {
    if (g.cab.FEN && g.cab.FEN.split(' ').slice(0, 4).join(' ') !== INICIAL.split(' ').slice(0, 4).join(' ')) { outraPosicao++; return; }
    let raiz; try { raiz = arvore(g.itens, false); } catch (e) { try { raiz = arvore(g.itens, true); } catch { falhas.push({ n: n + 1, lance: e.message }); return; } }
    const titulo = [g.cab.ChapterName, g.cab.Event, [g.cab.White, g.cab.Black].filter(x => x && x !== '?').join(' – ')].find(x => x && x !== '?') || '';
    const pilha = [{ no: raiz, sans: [], fens: [INICIAL], desvio: -1 }];
    while (pilha.length) {
      const { no, sans, fens, desvio } = pilha.pop();
      if (no.c) notas.set(no.fen, { t: no.c, ucis: caminho(no) });
      if (!no.filhos.length) {
        let k = sans.length; if (k && ((k - 1) % 2 === 0) !== (lado === 'w')) k--;
        if (k) linhas.push({ sans: sans.slice(0, k), fens: fens.slice(0, k + 1), titulo, desvio: desvio < k ? desvio : -1 });
      }
      for (let i = no.filhos.length - 1; i >= 0; i--) { const f = no.filhos[i]; pilha.push({ no: f, sans: [...sans, f.san], fens: [...fens, f.fen], desvio: i ? sans.length : desvio }); }
    }
  });
  return { linhas: semRepetir(linhas), notas: [...notas].map(([fen, x]) => ({ fen, ...x })), falhas, outraPosicao };
}
const caminho = no => { const r = []; for (; no.pai; no = no.pai) r.unshift(no.uci); return r; };
// Uma linha que é só o começo de outra não precisa de treino próprio.
function semRepetir(linhas) {
  const chaves = linhas.map(l => `${l.sans.join(' ')} `), ordem = [...chaves].sort();
  const sobra = new Set(ordem.filter((k, i) => !ordem[i + 1]?.startsWith(k)));
  return linhas.filter((_, i) => sobra.delete(chaves[i]));
}

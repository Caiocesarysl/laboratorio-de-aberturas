import { Chess } from 'chess.js';
import { prefs } from './progresso.js';
const LETRAS = { pt: { N: 'C', B: 'B', R: 'T', Q: 'D', K: 'R' }, en: { N: 'N', B: 'B', R: 'R', Q: 'Q', K: 'K' }, fig: { N: '♞', B: '♝', R: '♜', Q: '♛', K: '♚' } };
export const lance = san => san.replace(/[NBRQK]/g, l => LETRAS[prefs.notacao][l]);
const LANCE = /(^|[^A-Za-zÀ-ú])([NCBRQK])([a-h]?[1-8]?x?[a-h][1-8])/g;
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Nas aulas os lances são escritos em inglês (ou com C de cavalo); aqui viram a notação escolhida.
export const texto = t => esc(t.replace(/[[\]]/g, '').replace(LANCE, (_, a, p, r) => a + LETRAS[prefs.notacao][p === 'C' ? 'N' : p] + r));
export const numero = i => `${Math.floor(i / 2) + 1}${i % 2 ? '...' : '.'}`;
// Rotas e diagonais escritas com hífen ("a viagem típica: b1-d2-f1-g3", "diagonal a2-g8"), para virar setas no tabuleiro.
// Só vale depois destas palavras: "d4-e5" sozinho costuma ser uma cadeia de peões, não um caminho.
const ROTA = /(diagonal|rota|caminho|cavalo|típica:)\s+([a-h][1-8](?:-[a-h][1-8])+)/g;
export const rotas = t => [...t.matchAll(ROTA)].flatMap(m => { const c = m[2].split('-'); return c.slice(1).map((x, i) => [c[i], x]); });
// Casas citadas na explicação (ex.: "mira f7"), para marcar no tabuleiro.
export const casas = t => [...new Set([...t.replace(ROTA, '').matchAll(/(?<![A-Za-zÀ-ú0-9.=\-\[])([a-h][1-8])(?![0-9\]])/g)].map(m => m[1]))].slice(0, 4);
export const limpo = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// PGN com os lances em português (Cf3, Dxd5, Txe1, Rg1): troca as letras das peças para o inglês, fora dos comentários e do cabeçalho.
const paraIngles = t => t.replace(/\[[^\]]*\]|\{[^}]*\}|\b([CDTRB])(?=[a-h]?[1-8]?x?[a-h][1-8])|=([CDTB])/g, (m, p, q) => p ? { C: 'N', D: 'Q', T: 'R', R: 'K', B: 'B' }[p] : q ? `=${{ C: 'N', D: 'Q', T: 'R', B: 'B' }[q]}` : m);
export function lerPgn(t) {
  let falha; for (const x of [t, paraIngles(t)]) { try { const j = new Chess(); j.loadPgn(x); if (j.history().length) return j; } catch (e) { falha = e; } }
  throw falha || new Error('vazio');
}
// Uma posição qualquer dentro de um endereço (#/explorar/fen:…), para as que não nascem dos lances desde o início.
export const caminhoFen = fen => `fen:${fen.replaceAll('/', '~').replaceAll(' ', '_')}`;
export const lerCaminhoFen = c => c?.startsWith('fen:') ? c.slice(4).replaceAll('~', '/').replaceAll('_', ' ') : null;
export { esc };

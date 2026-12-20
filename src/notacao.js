import { prefs } from './progresso.js';
const LETRAS = { pt: { N: 'C', B: 'B', R: 'T', Q: 'D', K: 'R' }, en: { N: 'N', B: 'B', R: 'R', Q: 'Q', K: 'K' }, fig: { N: '♞', B: '♝', R: '♜', Q: '♛', K: '♚' } };
export const lance = san => san.replace(/[NBRQK]/g, l => LETRAS[prefs.notacao][l]);
const LANCE = /(^|[^A-Za-zÀ-ú])([NCBRQK])([a-h]?[1-8]?x?[a-h][1-8])/g;
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Nas aulas os lances são escritos em inglês (ou com C de cavalo); aqui viram a notação escolhida.
export const texto = t => esc(t.replace(/[[\]]/g, '').replace(LANCE, (_, a, p, r) => a + LETRAS[prefs.notacao][p === 'C' ? 'N' : p] + r));
export const numero = i => `${Math.floor(i / 2) + 1}${i % 2 ? '...' : '.'}`;
// Casas citadas na explicação (ex.: "mira f7"), para marcar no tabuleiro.
export const casas = t => [...new Set([...t.matchAll(/(?<![A-Za-zÀ-ú0-9.=\-\[])([a-h][1-8])(?![0-9\]])/g)].map(m => m[1]))].slice(0, 4);
export const limpo = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export { esc };

// Suas linhas: as que você mesmo montou no laboratório ou importou de um PGN. Têm o mesmo formato das linhas das aulas,
// para o treino, as revisões e o Meu Jogo tratarem as duas do mesmo jeito.
import { aulas, percorrer, nomeAtual } from './livro.js';
import { hashPos } from './hash.mjs';
import { linhasGuardadas, guardarLinhas, apagarLinha, anotar, anotacao } from './progresso.js';
import { lerVariantes } from './pgn.mjs';
import { numero } from './notacao.js';

export const MAXIMO = 1000;
// As explicações das aulas valem também aqui, quando a posição é a mesma.
const notas = { get: h => { for (const a of aulas) { const n = a.notas.get(h); if (n) return n; } } };
export const minhaAula = { id: 'minhas', nome: 'Minhas linhas', notas, linhas: [] };

const chaveDe = (lado, sans) => hashPos(`${lado}|${sans.join('_')}`);
let vistas = null, prontas = new Map();
// Rejogar centenas de linhas é lento: lances e posições só são calculados quando alguém abre a linha.
function montar(chave, r) {
  const l = { aula: minhaAula, chave, nome: r.n, lado: r.l, tipo: 'variante', sans: r.s.split(' ') };
  const sob = (nome, f) => Object.defineProperty(l, nome, { configurable: true, get() { const value = f(); Object.defineProperty(l, nome, { value }); return value; } });
  sob('pos', () => percorrer(l.sans).map(p => ({ ...p, h: hashPos(p.fen) })));
  sob('lances', () => l.pos.slice(1).map(p => ({ san: p.san, uci: p.mov.lan })));
  sob('h', () => l.pos.map(p => p.h));
  return l;
}
export function minhas() {
  const g = linhasGuardadas(); if (g === vistas) return minhaAula.linhas;
  const novas = new Map(); for (const [k, r] of g) { const v = prontas.get(k); novas.set(k, v?.nome === r.n ? v : montar(k, r)); }
  vistas = g; prontas = novas; minhaAula.linhas = [...novas.values()]; return minhaAula.linhas;
}
export const minhaLinha = chave => { minhas(); return prontas.get(chave); };
export const tirarMinha = chave => apagarLinha(chave);
export const sansDe = l => l.sans || (l.sansProntos ||= l.lances.map(x => x.san));

// Guarda linhas novas: [{ nome, lado, sans }]. Uma linha mais longa substitui a que era só o começo dela; se já existe
// outra igual ou mais longa, nada muda (fora o nome, quando é a mesma linha).
export function salvar(novas) {
  const r = { novas: 0, repetidas: 0, substituidas: 0, semEspaco: 0 }, por = [], tira = new Set(); let n = minhas().length;
  const texto = l => `${l.lado}${l.sans.join(' ')} `, tem = new Map(minhas().map(l => [texto(l), l.chave]));
  for (const x of novas) {
    const k = texto(x), chave = chaveDe(x.lado, x.sans);
    if (tem.has(k)) { r.repetidas++; if (x.renomear) por.push([chave, x]); continue; }
    let maior = false; const menores = []; for (const [t, c] of tem) { if (t.startsWith(k)) { maior = true; break; } if (k.startsWith(t)) menores.push([t, c]); }
    if (maior) { r.repetidas++; continue; }
    if (n - menores.length >= MAXIMO) { r.semEspaco++; continue; }
    for (const [t, c] of menores) { tem.delete(t); tira.add(c); r.substituidas++; n--; }
    tem.set(k, chave); por.push([chave, x]); r.novas++; n++;
  }
  const ficam = new Set(tem.values());
  r.gravou = guardarLinhas(por.filter(([c]) => ficam.has(c)).map(([c, x]) => [c, { n: x.nome, l: x.lado, s: x.sans.join(' ') }]), [...tira]);
  return r;
}

export const nomeDaPosicao = fens => nomeAtual(fens)?.[1] || '';
// Importa um PGN com variantes. Os comentários viram anotações suas, sem passar por cima das que já existem.
export function importarPgn(t, lado) {
  const x = lerVariantes(t, lado); let comentarios = 0;
  const linhas = x.linhas.map(l => {
    const base = l.titulo || nomeDaPosicao(l.fens) || 'Linha importada', k = l.desvio;
    return { lado, sans: l.sans, nome: `${base}${k >= 0 ? `, ${numero(k)} ${l.sans[k]}` : ''}`.slice(0, 120) };
  });
  const r = salvar(linhas);
  for (const c of x.notas) { const h = hashPos(c.fen); if (!anotacao(h)) { anotar(h, c.t, c.ucis.join('-'), true); comentarios++; } }
  if (comentarios) anotar(null);
  return { ...r, comentarios, falhas: x.falhas, outraPosicao: x.outraPosicao, lidas: x.linhas.length };
}

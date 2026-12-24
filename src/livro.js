import { Chess } from 'chess.js';
import { hashPos } from './hash.mjs';
import { criarMapa } from './alvos.mjs';
const dados = JSON.parse(document.getElementById('dados').textContent);
export const { aulas, nomes, linhas: totalLinhas } = dados;
const livro = new Map(dados.livro.split('\n').map(l => { const [h, n, m] = l.split('|'); return [h, [n, m]]; }));
// Aberturas e variantes para escolher antes de jogar (dados/variantes.txt) e o mapa que leva até elas.
export const variantes = dados.variantes || [];
let mapa; export const mapaDoLivro = () => mapa ||= criarMapa(dados.livro, dados.ligacoes);
export function consultar(fen) {
  const r = livro.get(hashPos(fen)); if (!r) return null;
  return { nome: r[0] === '' ? null : nomes[r[0]], lances: r[1] ? r[1].split(' ').map(x => { const i = x.lastIndexOf(':'); return { san: x.slice(0, i), n: +x.slice(i + 1) }; }) : [] };
}
// Posições de uma sequência de SAN: devolve a lista [{fen, san, de, para}], começando na inicial.
export function percorrer(sans) {
  const j = new Chess(), r = [{ fen: j.fen() }];
  for (const s of sans) { const m = j.move(s); r.push({ fen: j.fen(), san: m.san, de: m.from, para: m.to, mov: m }); }
  return r;
}
// Valor calculado só na primeira vez que alguém pede (rejogar tudo na abertura do app levava vários segundos).
const sobDemanda = (o, nome, f) => Object.defineProperty(o, nome, { configurable: true, enumerable: true, get() { const v = f(); Object.defineProperty(o, nome, { value: v, writable: true, enumerable: true }); return v; } });
export const nomeAtual = fens => { for (let i = fens.length - 1; i >= 0; i--) { const n = consultar(fens[i])?.nome; if (n) return n; } return null; };
// Junta comentários e linhas que passam pela mesma posição dentro de cada aula.
const porPosicao = new Map();
for (const a of aulas) {
  a.notas = new Map();
  for (const l of a.linhas) {
    l.aula = a; l.h = l.hs.split(' ');
    sobDemanda(l, 'pos', () => percorrer(l.lances.map(x => x.san)).map((p, i) => ({ ...p, h: l.h[i] })));
    l.h.forEach((h, i) => {
      const x = l.lances[i - 1];
      if (x?.nota && !a.notas.has(h)) a.notas.set(h, x.nota);
      if (i >= 2) { if (!porPosicao.has(h)) porPosicao.set(h, []); const v = porPosicao.get(h); if (!v.some(y => y.a === a)) v.push({ a, l, i }); }
    });
  }
}
// Táticas que nasceram das aberturas das aulas (taticas/taticas.json).
export const taticas = dados.taticas || [];
export const idTatica = t => `tatica/${t.id}`;
export const aulasNaPosicao = fen => porPosicao.get(hashPos(fen)) || [];

// Partidas históricas: posições, nome da abertura jogada e a aula mais próxima dela.
export const partidas = dados.partidas;
for (const p of partidas) {
  sobDemanda(p, 'pos', () => percorrer(p.lances.map(x => x.san)));
  p.abertura = p.ab < 0 ? null : nomes[p.ab];
  if (p.au) { const [ia, il, i] = p.au, a = aulas[ia]; p.aula = { a, l: a.linhas[il], i }; }
  p.rv = p.revisao && { classes: p.revisao.c, precisao: { w: p.revisao.a[0], b: p.revisao.a[1] }, serie: p.revisao.s, melhores: p.revisao.m };
  p.crit = new Map((p.criticos || []).map(c => [c[0], { t: c[1], alt: c[2], c1: c[3], c2: c[4] }]));
}
// Índice de posições (4º ao 40º meio-lance) das partidas, montado no primeiro uso.
let partidasPorPosicao;
export function partidasNaPosicao(fen) {
  if (!partidasPorPosicao) {
    partidasPorPosicao = new Map();
    for (const p of partidas) p.hs.split(' ').forEach((h, k) => { if (!h) return; if (!partidasPorPosicao.has(h)) partidasPorPosicao.set(h, []); partidasPorPosicao.get(h).push({ p, i: k + 4 }); });
  }
  return partidasPorPosicao.get(hashPos(fen)) || [];
}

const PECA = { p: 'o peão', n: 'o cavalo', b: 'o bispo', r: 'a torre', q: 'a dama', k: 'o rei' };
export function nota(linha, i) {
  const x = linha.lances[i - 1], p = linha.pos[i]; if (!x) return '';
  const n = x.nota || linha.aula.notas.get(p.h); if (n) return n;
  return descrever(p.mov, linha.pos[i - 1].san?.includes('+'));
}
// Descrição automática de um lance sem comentário escrito.
export function descrever(m, respondeXeque) {
  const partes = respondeXeque ? ['Responde ao xeque.'] : [];
  if (m.san.startsWith('O-O')) partes.push('Roque: o rei fica protegido e a torre entra no jogo.');
  else if (m.captured) partes.push(`Captura ${PECA[m.captured]} em ${m.to}.`);
  else if (m.piece === 'p') partes.push(/[de]/.test(m.to[0]) ? `O peão avança para ${m.to} e disputa o centro.` : `O peão avança para ${m.to}.`);
  else if (/[nb]/.test(m.piece) && /[18]/.test(m.from[1])) partes.push(`Desenvolve ${PECA[m.piece]} para ${m.to}.`);
  else partes.push(`Leva ${PECA[m.piece]} de ${m.from} para ${m.to}.`);
  if (m.san.includes('#')) partes.push('Xeque-mate.'); else if (m.san.includes('+')) partes.push('É xeque: a resposta é obrigatória.');
  return partes.join(' ');
}
// Outros caminhos da mesma aula que saem desta posição.
export function desvios(linha, i) {
  const h = linha.h[i], prox = linha.lances[i]?.san, r = new Map();
  for (const l of linha.aula.linhas) if (l !== linha) { const k = l.h.indexOf(h), s = l.lances[k]?.san; if (k >= 0 && s && s !== prox && !r.has(s)) r.set(s, { linha: l, i: k + 1, san: s }); }
  return [...r.values()];
}

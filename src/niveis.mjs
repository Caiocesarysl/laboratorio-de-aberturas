// Níveis do computador. Em vez do Skill Level do Stockfish (que só sorteia entre os quatro melhores lances e quase
// não erra), o motor avalia todos os lances e o nível decide com que frequência, e quanto, ele se engana.
// erro: chance de tentar um lance ruim (perde 10 ou mais pontos de chance de vitória), quando existe algum.
// teto: o pior engano que o nível aceita, em pontos; grave: quanto maior, mais comuns os enganos grandes.
// solto: folga entre os lances bons (0 seria sempre o melhor). prof: profundidade da busca; linhas: quantos lances
// avaliar (sem isso, todos). O último nível joga sempre o melhor lance do motor.
import { Chess } from 'chess.js';
import { hashPos } from './hash.mjs';
export const NIVEIS = [
  { nome: 'Iniciante', txt: 'Entrega peças e não vê ameaças com frequência.', erro: .50, teto: 100, grave: 32, solto: 5, prof: 6 },
  { nome: 'Casual', txt: 'Ainda deixa passar muita tática, mas entrega menos.', erro: .34, teto: 80, grave: 22, solto: 4, prof: 7 },
  { nome: 'Intermediário', txt: 'Erra em cerca de um a cada cinco lances.', erro: .21, teto: 60, grave: 18, solto: 3.2, prof: 8 },
  { nome: 'Clube', txt: 'Joga com plano e às vezes não vê uma tática.', erro: .14, teto: 45, grave: 14, solto: 2.5, prof: 8 },
  { nome: 'Forte', txt: 'Erra pouco, e quase nunca feio.', erro: .08, teto: 35, grave: 11, solto: 1.8, prof: 9 },
  { nome: 'Muito forte', txt: 'Raramente erra; você precisa construir a vantagem.', erro: .04, teto: 25, grave: 8, solto: 1.2, prof: 9 },
  { nome: 'Mestre', txt: 'Quase não erra.', erro: .015, teto: 20, grave: 6, solto: .8, prof: 11, linhas: 10 },
  { nome: 'Máximo', txt: 'O melhor lance que o motor encontra.', prof: 18 },
];
export const linhasDe = n => n.erro === undefined ? 1 : n.linhas || 250;
const ERRO = 10, VALOR = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const chance = c => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * c)) - 1);

// O quanto um lance "chama a atenção" de uma pessoa. Os enganos saem daqui: capturas gulosas, xeques, lances de
// desenvolvimento que não veem a ameaça; entregar uma peça numa casa claramente atacada é raro.
function atracao(j, m, destino) {
  let p = 1; const eu = m.color, ele = eu === 'w' ? 'b' : 'w';
  if (new Chess(m.after).isStalemate()) p *= .1;
  if (m.captured) p *= m.to === destino ? 3 : 2;
  if (m.san.includes('+')) p *= 1.5;
  if (m.san.startsWith('O-O')) p *= 2; else if (m.piece === 'k') p *= .4;
  if ('nb'.includes(m.piece) && m.from[1] === (eu === 'w' ? '1' : '8')) p *= 1.5;
  if (m.piece === 'p' && 'ah'.includes(m.from[0])) p *= .6;
  if (m.piece !== 'k') {
    const ataques = j.attackers(m.to, ele).map(c => VALOR[j.get(c).type]), ganho = m.captured ? VALOR[m.captured] : 0;
    const apoio = j.attackers(m.to, eu).some(c => c !== m.from) || m.piece === 'p';
    if (ataques.length && ganho < VALOR[m.piece] && (!apoio || Math.min(...ataques) < VALOR[m.piece] - ganho)) p *= .15;
  }
  return p;
}
// lances: [{ uci, v }], com v em centésimos de peão para quem joga (mate em n = ±(10000 - n)). destino: casa do último lance do adversário.
// vistas: identificadores das posições que já apareceram na partida, para quem está melhor não ficar repetindo lances.
export function escolher(fen, lances, nivel, { destino, vistas, sorte = Math.random } = {}) {
  const j = new Chess(fen), legais = new Map(j.moves({ verbose: true }).map(m => [m.lan, m]));
  const topo = Math.max(...lances.map(x => x.v));
  const l = lances.filter(x => legais.has(x.uci)).map(x => ({ ...x, m: legais.get(x.uci), perda: chance(topo) - chance(x.v) }));
  if (!l.length) return null;
  const tirar = (lista, peso) => { const ps = lista.map(peso); let r = sorte() * ps.reduce((a, b) => a + b, 0); return (lista[ps.findIndex(p => (r -= p) <= 0)] || lista[0]).uci; };
  // Retomar uma peça é o lance mais fácil de ver: nele, o engano é bem mais raro.
  const melhor = l.reduce((a, b) => b.v > a.v ? b : a), obvio = melhor.m.captured && melhor.m.to === destino;
  // Com vantagem decisiva a posição é mais simples de jogar, e o engano também fica mais raro.
  if (sorte() < nivel.erro * (obvio ? .35 : 1) * (topo > 500 ? .3 : 1)) {
    const ruins = l.filter(x => x.perda >= ERRO && x.perda <= nivel.teto);
    if (ruins.length) return tirar(ruins, x => atracao(j, x.m, destino) * Math.exp(-x.perda / nivel.grave));
  }
  // Com a partida decidida, a chance de vitória quase não muda: a vantagem em peões e a distância do mate é que fazem avançar.
  const valor = v => Math.abs(v) > 9000 ? Math.sign(v) * (20 + 10 / Math.max(1, 10000 - Math.abs(v))) : Math.sign(v) * 4 * Math.log(1 + Math.abs(v) / 100);
  const repete = x => topo > 100 && vistas?.has(hashPos(x.m.after)) ? .05 : 1;
  return tirar(l.filter(x => x.perda < ERRO), x => repete(x) * Math.exp(-(x.perda + valor(topo) - valor(x.v)) / nivel.solto) * Math.sqrt(atracao(j, x.m, destino)));
}

// Revisão da partida: classifica cada lance e calcula a precisão de cada lado, a partir das avaliações do Stockfish.
// Usado no build (partidas históricas) e no navegador (partidas importadas). Só depende do chess.js.
import { Chess } from 'chess.js';

// Chance de vitória (0 a 100) a partir da avaliação em centipeões, como o Lichess.
export const chance = c => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * c)) - 1);
export const notaMotor = (tipo, v) => tipo === 'mate' ? (v > 0 ? 10000 - v : -10000 - v) : v;

// Categorias, na ordem do resumo. Os limites de perda (em pontos de chance) seguem o Lichess: 5, 10 e 15.
export const CATEGORIAS = [
  { c: 'B', nome: 'Brilhante', sinal: '!!', cor: '#26c2a3' },
  { c: 'E', nome: 'Excelente', sinal: '!', cor: '#749bbf' },
  { c: 'M', nome: 'Melhor', sinal: '★', cor: '#81b64c' },
  { c: 'O', nome: 'Ótimo', sinal: '✓', cor: '#81b64c' },
  { c: 'G', nome: 'Bom', sinal: '✓', cor: '#95b776' },
  { c: 'L', nome: 'Livro', sinal: '≡', cor: '#d5a47d' },
  { c: 'I', nome: 'Imprecisão', sinal: '?!', cor: '#f7c631' },
  { c: 'R', nome: 'Erro', sinal: '?', cor: '#ffa459' },
  { c: 'P', nome: 'Chance perdida', sinal: '✕', cor: '#ff7769' },
  { c: 'C', nome: 'Capivarada', sinal: '??', cor: '#fa412d' },
];
export const CATEGORIA = Object.fromEntries(CATEGORIAS.map(x => [x.c, x]));
const IMPRECISAO = 5, ERRO = 10, CAPIVARADA = 15;
const UNICO = 12, CASTIGO = 6, MINIMO = 30;

const VALOR = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
// Lances óbvios: recapturar, ou tirar do ataque uma peça ameaçada por outra de menor valor (ou sem defesa).
export function obvio(fen, mv, anterior) {
  if (mv.captured && anterior?.to === mv.to) return true;
  if (mv.captured || /[+#]/.test(mv.san)) return false;
  const j = new Chess(fen), outro = mv.color === 'w' ? 'b' : 'w', atacantes = j.attackers(mv.from, outro);
  if (!atacantes.length) return false;
  return atacantes.some(c => VALOR[j.get(c).type] < VALOR[mv.piece]) || !j.attackers(mv.from, mv.color).length;
}
// Troca de capturas numa casa (sem raios X): quanto o lado que captura primeiro ganha, no melhor caso.
function troca(j, casa, alvo, captura) {
  const val = c => VALOR[j.get(c).type];
  const lista = cor => j.attackers(casa, cor).map(val).sort((x, y) => x - y);
  const ataca = lista(captura), defende = lista(captura === 'w' ? 'b' : 'w');
  const ganhos = []; let emJogo = alvo, i = 0, d = 0, vez = 0;
  while (vez % 2 === 0 ? i < ataca.length : d < defende.length) {
    ganhos.push(emJogo); emJogo = vez % 2 === 0 ? ataca[i++] : defende[d++]; vez++;
  }
  // Cada lado pode parar de capturar quando não lhe convém (minimax de trás para frente).
  let r = 0; for (let k = ganhos.length - 1; k >= 0; k--) r = Math.max(0, ganhos[k] - r);
  return r;
}
// Sacrifício de verdade: depois do lance, a peça que se moveu (3+ pontos) pode ser ganha pelo adversário
// com lucro de 2+ pontos na troca, descontado o que o lance capturou.
export function sacrificio(fenDepois, mv) {
  if (VALOR[mv.piece] < 3 || VALOR[mv.piece] > 9) return false;
  const j = new Chess(fenDepois), outro = mv.color === 'w' ? 'b' : 'w';
  return troca(j, mv.to, VALOR[mv.piece], outro) - (mv.captured ? VALOR[mv.captured] : 0) >= 2;
}

/**
 * Classifica os lances de uma partida.
 * fens[k]: posição antes do lance k (fens[n] é a final); mvs[k]: lance k no formato do chess.js;
 * av[k]: { melhor, n1, segundo, n2 } do ponto de vista de quem joga na posição k (ou null, se não analisada);
 * livro(k): o lance k está na base de aberturas.
 * Devolve { classes: 'texto com uma letra por lance', serie: chance das Brancas em cada posição (ou null),
 *           melhores: { k: uci } para lances que não foram o melhor, alternativas: { k: uci do 2º melhor },
 *           precisao: { w, b } }.
 */
export function classificar(fens, mvs, av, livro) {
  const n = mvs.length, classes = [], serie = [], melhores = {}, alternativas = {}, pares = [];
  const brancas = (k, v) => k % 2 ? 100 - v : v;
  for (let k = 0; k <= n; k++) serie[k] = av[k] ? Math.round(brancas(k, chance(av[k].n1)) * 10) / 10 : null;
  for (let k = 0; k < n; k++) {
    const a = av[k], b = av[k + 1], mv = mvs[k], uci = mv.lan;
    if (!a || !b) { classes[k] = livro(k) ? 'L' : '-'; continue; }
    // Consistência: o lance que o próprio motor indicou nunca é erro; e, se o adversário respondeu como o motor
    // esperava, a avaliação dois lances depois também conta (vale a melhor), para uma busca curta não punir o lance.
    const melhor = uci === a.melhor, c1 = chance(a.n1), c = av[k + 2];
    const segunda = c && mvs[k + 1] && mvs[k + 1].lan === b.melhor ? chance(c.n1) : 0;
    const depois = melhor ? Math.max(c1, chance(-b.n1)) : Math.max(chance(-b.n1), segunda), perda = melhor ? 0 : Math.max(0, c1 - depois);
    pares[k] = [c1, melhor ? c1 : depois];
    if (!melhor && a.melhor) melhores[k] = a.melhor;
    if (livro(k) && perda < ERRO) { classes[k] = 'L'; continue; }  // teoria é Livro, como no Chess.com, salvo erro claro
    const anterior = classes[k - 1], adversarioErrou = 'RCP'.includes(anterior || '-');
    if (perda >= ERRO && adversarioErrou && c1 >= 60) { classes[k] = 'P'; continue; }
    if (perda >= CAPIVARADA) { classes[k] = 'C'; continue; }
    if (perda >= ERRO) { classes[k] = 'R'; continue; }
    if (perda >= IMPRECISAO) { classes[k] = 'I'; continue; }
    const bom = melhor || perda < 2, c2 = a.segundo ? chance(a.n2) : null;
    if (bom && depois >= 45 && c1 < 98 && sacrificio(fens[k + 1], mv) && !obvio(fens[k], mv, mvs[k - 1])) { classes[k] = 'B'; continue; }
    if (bom && c2 !== null && c1 >= MINIMO && c1 - c2 >= (adversarioErrou ? CASTIGO : UNICO) && !obvio(fens[k], mv, mvs[k - 1])) { classes[k] = 'E'; alternativas[k] = a.segundo; continue; }
    classes[k] = melhor ? 'M' : perda < 2 ? 'O' : 'G';
  }
  return { classes: classes.join(''), serie, melhores, alternativas, pares, precisao: precisao(serie, pares) };
}

// Precisão por lance e da partida (fórmula do Lichess: média ponderada pela volatilidade e média harmônica).
const precisaoLance = (antes, depois) => depois >= antes ? 100 : Math.max(0, Math.min(100, 103.1668100711649 * Math.exp(-0.04354415386753951 * (antes - depois)) - 3.166924740191411 + 1));
export function precisao(serie, pares = []) {
  // Usa o trecho contínuo de posições analisadas.
  const ini = serie.findIndex(x => x !== null); if (ini < 0) return { w: null, b: null };
  let fim = ini; while (fim + 1 < serie.length && serie[fim + 1] !== null) fim++;
  const xs = serie.slice(ini, fim + 1); if (xs.length < 3) return { w: null, b: null };
  const tam = Math.max(2, Math.min(8, Math.floor((xs.length - 1) / 10)));
  const janelas = [...Array(Math.max(0, Math.min(tam, xs.length) - 2)).fill(xs.slice(0, tam)), ...Array.from({ length: xs.length - tam + 1 }, (_, i) => xs.slice(i, i + tam))];
  const desvio = v => { const m = v.reduce((a, b) => a + b, 0) / v.length; return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length); };
  const pesos = janelas.map(v => Math.max(0.5, Math.min(12, desvio(v))));
  const lados = { w: [], b: [] };
  for (let i = 0; i < xs.length - 1; i++) {
    const k = ini + i, lado = k % 2 ? 'b' : 'w', [antes, depois] = pares[k] || (lado === 'w' ? [xs[i], xs[i + 1]] : [100 - xs[i], 100 - xs[i + 1]]);
    lados[lado].push([precisaoLance(antes, depois), pesos[i] ?? 0.5]);
  }
  const media = v => {
    if (!v.length) return null;
    const ponderada = v.reduce((a, [x, p]) => a + x * p, 0) / v.reduce((a, [, p]) => a + p, 0);
    const harmonica = v.length / v.reduce((a, [x]) => a + 1 / Math.max(x, 1), 0);
    return Math.round((ponderada + harmonica) / 2 * 10) / 10;
  };
  return { w: media(lados.w), b: media(lados.b) };
}

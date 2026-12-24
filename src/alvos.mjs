// Conduz a partida até a variante escolhida. O livro vira um mapa de posições ligadas por lances; para cada variante,
// o mapa diz a quantos lances ela está de qualquer posição. Assim, outra ordem de lances também chega lá.
// livro: uma posição por linha ("id|nome|San:n San:n"); ligacoes: na mesma ordem, os lances que levam de uma posição do
// livro a outra ("e2e4:posição"), primeiro os que estão no livro e depois os que só aparecem por transposição.
export function criarMapa(livro, ligacoes) {
  const indice = new Map(), pesos = [];
  livro.split('\n').forEach((l, i) => { const [h, , m] = l.split('|'); indice.set(h, i); pesos.push(m ? m.split(' ').map(x => +x.slice(x.lastIndexOf(':') + 1)) : []); });
  const filhos = ligacoes.split('\n').map((l, i) => l ? l.split(' ').map((x, k) => { const [uci, j] = x.split(':'); return { uci, para: parseInt(j, 36), n: pesos[i][k] || .05 }; }) : []);
  const pais = filhos.map(() => []); filhos.forEach((fs, i) => fs.forEach(f => pais[f.para].push(i)));
  return { indice, filhos, pais, alvos: new Map() };
}
// Quantos meios-lances faltam, de cada posição, para entrar na variante definida pelas posições hs (0 = já entrou).
// Contam como entrada as próprias posições hs e as que nascem delas por até dois lances comuns do livro: é assim que
// 1.d4 d5 2.Nf3 e6 3.c4 vale como Gambito da Dama Recusado. Lances raros ficam de fora, senão até 1.e4 "levaria" a ele.
const COMUM = .08;
function distancias(mapa, hs) {
  const chave = hs.join(); if (mapa.alvos.has(chave)) return mapa.alvos.get(chave);
  const fila = hs.map(h => mapa.indice.get(h)).filter(i => i !== undefined), d = new Map(fila.map(i => [i, 0]));
  for (let nivel = 0, k = 0; nivel < 2; nivel++) for (const fim = fila.length; k < fim; k++) {
    const fs = mapa.filhos[fila[k]]; for (const f of fs) if (f.n >= 1 && f.n >= fs[0].n * COMUM && !d.has(f.para)) { d.set(f.para, 0); fila.push(f.para); }
  }
  for (let k = 0; k < fila.length; k++) for (const p of mapa.pais[fila[k]]) if (!d.has(p)) { d.set(p, d.get(fila[k]) + 1); fila.push(p); }
  mapa.alvos.set(chave, d); return d;
}
// Até quantos meios-lances além da linha direta ainda contam como "outra ordem", e não como outra abertura.
const FOLGA = 2;
// hs: identificadores das posições da partida, desde a inicial. alvo: { hs, n }.
// Devolve 0 se a variante já apareceu, quantos meios-lances faltam, ou null se a partida saiu do caminho dela.
export function falta(mapa, alvo, hs) {
  const d = distancias(mapa, alvo.hs), em = h => d.get(mapa.indice.get(h));
  if (hs.some(h => em(h) === 0)) return 0;
  const n = em(hs.at(-1)); return n !== undefined && n + hs.length - 1 <= alvo.n + FOLGA ? n : null;
}
// Lances que levam à variante pelo caminho mais curto, dos mais comuns para os mais raros: [{ uci, n }].
export function rumo(mapa, alvo, h) {
  const d = distancias(mapa, alvo.hs), fs = (mapa.filhos[mapa.indice.get(h)] || []).filter(f => d.has(f.para));
  const menor = Math.min(...fs.map(f => d.get(f.para)));
  return fs.filter(f => d.get(f.para) === menor).sort((a, b) => b.n - a.n);
}
export function sortear(lista, peso = x => x.n, sorte = Math.random) {
  let r = sorte() * lista.reduce((s, x) => s + peso(x), 0); return lista.find(x => (r -= peso(x)) <= 0) || lista.at(-1);
}

// Lê dados/variantes.txt: as aberturas e variantes que dá para escolher na tela Jogar.
import fs from 'node:fs';
import { Chess } from 'chess.js';
import { hashPos } from '../src/hash.mjs';

export function lerVariantes(arquivo = 'dados/variantes.txt') {
  const aberturas = [], erros = [];
  const fens = []; // posições destas linhas, para o mapa do livro conhecer todas
  const linha = (txt, onde) => {
    const j = new Chess(), sans = [];
    for (const s of txt.trim().split(/\s+/)) { try { sans.push(j.move(s, { strict: true }).san); fens.push(j.fen()); } catch { erros.push(`${onde}: lance ilegal ou mal escrito, ${s}`); return null; } }
    return { h: hashPos(j.fen()), sans };
  };
  // hs: posições que contam como a variante; sans: os lances da primeira; n: meios-lances da mais comprida.
  const ponto = (txt, onde) => { const ps = txt.split(';').map(t => linha(t, onde)).filter(Boolean); return { hs: ps.map(p => p.h), sans: ps[0]?.sans, n: Math.max(...ps.map(p => p.sans.length)) }; };
  fs.readFileSync(arquivo, 'utf8').split(/\r?\n/).forEach((l, i) => {
    const onde = `${arquivo}:${i + 1}`; if (!l.trim() || l.startsWith('//')) return;
    const c = l.replace(/^#\s*/, '').split('|').map(x => x.trim());
    if (l.startsWith('+')) return linha(l.slice(1), onde);
    if (l.startsWith('#')) {
      if (c.length !== 4) return erros.push(`${onde}: esperado "# id | Nome | Grupo | lances"`);
      if (aberturas.some(a => a.id === c[0])) erros.push(`${onde}: id repetido, ${c[0]}`);
      const p = ponto(c[3], onde); aberturas.push({ id: c[0], nome: c[1], grupo: c[2], ...p, vs: [] }); return;
    }
    const a = aberturas.at(-1); if (c.length !== 2 || !a) return erros.push(`${onde}: esperado "Nome da variante | lances"`);
    if (a.vs.some(v => v.nome === c[0])) erros.push(`${onde}: variante repetida, ${c[0]}`);
    a.vs.push({ nome: c[0], ...ponto(c[1], onde) });
  });
  return { aberturas, fens, erros };
}

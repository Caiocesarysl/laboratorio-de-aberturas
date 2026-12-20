// Gera laboratorio.html: um único arquivo com app, aulas, livro de aberturas, peças, fontes e motor.
import fs from 'node:fs';
import { build } from 'esbuild';
import { Chess } from 'chess.js';
import { lerAulas } from './ler-aulas.mjs';
import { lerPartidas } from './ler-partidas.mjs';
import { traduzir } from './traduzir.mjs';
import { hashPos } from '../src/hash.mjs';

const { aulas, erros } = lerAulas(), { partidas, erros: errosP } = lerPartidas();
if (erros.length || errosP.length) { console.error([...erros, ...errosP].join('\n')); process.exit(1); }
const criticos = fs.existsSync('partidas/criticos.json') ? JSON.parse(fs.readFileSync('partidas/criticos.json', 'utf8')) : {};
for (const p of partidas) if (criticos[p.id]) p.criticos = criticos[p.id];
const revisoes = fs.existsSync('partidas/revisao.json') ? JSON.parse(fs.readFileSync('partidas/revisao.json', 'utf8')) : {};
for (const p of partidas) if (revisoes[p.id]) p.revisao = revisoes[p.id];

// Livro: cada posição conhecida guarda nome (se tiver) e continuações com a contagem de linhas.
const pos = new Map(), nomes = [], vistos = new Map();
const no = h => pos.get(h) || (pos.set(h, { n: -1, m: new Map() }), pos.get(h));
let linhas = 0;
for (const f of 'abcde') for (const l of fs.readFileSync(`dados/eco/${f}.tsv`, 'utf8').trim().split(/\r?\n/).slice(1)) {
  const [eco, nome, pgn] = l.split('\t'); linhas++;
  const sans = pgn.split(/\s+/).filter(x => !/^\d+\./.test(x));
  const j = new Chess(); let h = hashPos(j.fen());
  for (const s of sans) { const n = no(h), san = j.move(s).san; n.m.set(san, (n.m.get(san) || 0) + 1); h = hashPos(j.fen()); no(h); }
  const k = `${eco}|${nome}`; let i = vistos.get(k);
  if (i === undefined) { i = nomes.length; vistos.set(k, i); nomes.push([eco, traduzir(nome), nome, sans.join(' ')]); }
  else if (sans.join(' ').length < nomes[i][3].length) nomes[i][3] = sans.join(' ');
  no(h).n = i;
}
const livro = [...pos].map(([h, n]) => `${h}|${n.n < 0 ? '' : n.n}|${[...n.m].sort((a, b) => b[1] - a[1]).map(([s, c]) => `${s}:${c}`).join(' ')}`).join('\n');

const b64 = p => fs.readFileSync(p).toString('base64');
const fonte = (fam, pac, peso) => `@font-face{font-family:'${fam}';font-weight:${peso};font-display:swap;src:url(data:font/woff2;base64,${b64(`node_modules/@fontsource/${pac}/files/${pac}-latin-${peso}-normal.woff2`)}) format('woff2')}`;
const pecas = fs.readdirSync('dados/pecas').map(f => `.p-${f.slice(0, 2)}{background-image:url(data:image/svg+xml;base64,${b64(`dados/pecas/${f}`)})}`).join('\n');
const css = [fonte('Alegreya', 'alegreya', 400), fonte('Alegreya', 'alegreya', 700), fonte('Alegreya Sans', 'alegreya-sans', 400), fonte('Alegreya Sans', 'alegreya-sans', 500), fonte('Alegreya Sans', 'alegreya-sans', 700), pecas, fs.readFileSync('src/estilo.css', 'utf8')].join('\n');

const js = (await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, write: false, format: 'iife', target: 'es2021', charset: 'utf8' })).outputFiles[0].text;
const seguro = s => s.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
const html = `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Laboratório de Aberturas</title>
<link rel="icon" href="data:image/svg+xml;base64,${b64('dados/pecas/wN.svg')}">
<link rel="manifest" href="manifest.webmanifest"><meta name="theme-color" content="#23291f"><link rel="apple-touch-icon" href="icones/icone-192.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Aberturas">
<style>${css}</style></head><body><div id="app"></div>
<script type="application/json" id="dados">${JSON.stringify({ aulas, partidas, nomes, livro, linhas }).replace(/</g, '\\u003c')}</script>
<script type="text/plain" id="motor-js">${b64('motor/stockfish-19-lite-single.js')}</script>
<script type="text/plain" id="motor-wasm">${b64('motor/stockfish-19-lite-single.wasm')}</script>
<script>${seguro(js)}</script>
<script>if ('serviceWorker' in navigator && location.protocol === 'https:' && location.hostname !== 'laboratorio.local') navigator.serviceWorker.register('sw.js').catch(() => {});</script></body></html>`;
fs.writeFileSync('laboratorio.html', html);
console.log(`laboratorio.html: ${(html.length / 1e6).toFixed(1)} MB. ${aulas.length} aulas, ${partidas.length} partidas, ${linhas} linhas na base, ${nomes.length} nomes, ${pos.size} posições.`);

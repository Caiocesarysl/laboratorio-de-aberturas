// Gera laboratorio.html: um único arquivo com app, aulas, livro de aberturas, peças, fontes e motor.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { build } from 'esbuild';
import { Chess } from 'chess.js';
import { lerAulas } from './ler-aulas.mjs';
import { lerPartidas } from './ler-partidas.mjs';
import { lerVariantes } from './ler-variantes.mjs';
import { traduzir } from './traduzir.mjs';
import { hashPos } from '../src/hash.mjs';
import { criarMapa } from '../src/alvos.mjs';

// Rejogar aulas, partidas e variantes leva uns 30 segundos. O resultado fica em .cache/ e só é refeito quando
// algum arquivo de entrada (ou algum destes scripts) muda.
const pasta = (d, ext) => fs.readdirSync(d).filter(f => f.endsWith(ext)).sort().map(f => `${d}/${f}`);
const entradas = [...pasta('aulas', '.txt'), ...pasta('partidas', '.txt'), ...pasta('partidas/acervo', '.txt'), ...pasta('partidas', '.json'), ...pasta('dados/eco', '.tsv'), ...pasta('dados', '.txt'), ...pasta('taticas', '.json'), ...pasta('scripts', '.mjs'), 'src/hash.mjs', 'src/alvos.mjs', 'package-lock.json'];
const marca = createHash('sha256'); for (const f of entradas) marca.update(f).update(fs.readFileSync(f));
const guardado = `.cache/dados-${marca.digest('hex').slice(0, 16)}.json`;
let dados;
if (fs.existsSync(guardado)) dados = JSON.parse(fs.readFileSync(guardado, 'utf8'));
else {
  dados = calcular(); fs.mkdirSync('.cache', { recursive: true });
  for (const f of fs.readdirSync('.cache')) if (/^dados-[0-9a-f]{16}\.json$/.test(f)) fs.rmSync(`.cache/${f}`);
  fs.writeFileSync(guardado, JSON.stringify(dados));
}
const { aulas, partidas, nomes, linhas } = dados;

function calcular() {
  const { aulas, erros } = lerAulas(), { partidas, erros: errosP } = lerPartidas(), { aberturas: variantes, fens: fensV, erros: errosV } = lerVariantes();
  if (erros.length || errosP.length || errosV.length) { console.error([...erros, ...errosP, ...errosV].join('\n')); process.exit(1); }
  const criticos = fs.existsSync('partidas/criticos.json') ? JSON.parse(fs.readFileSync('partidas/criticos.json', 'utf8')) : {};
  for (const p of partidas) if (criticos[p.id]) p.criticos = criticos[p.id];
  const revisoes = fs.existsSync('partidas/revisao.json') ? JSON.parse(fs.readFileSync('partidas/revisao.json', 'utf8')) : {};
  for (const p of partidas) if (revisoes[p.id]) p.revisao = revisoes[p.id];

  // Livro: cada posição conhecida guarda nome (se tiver) e continuações com a contagem de linhas.
  const pos = new Map(), nomes = [], vistos = new Map();
  const no = (h, fen) => pos.get(h) || (pos.set(h, { n: -1, m: new Map(), fen }), pos.get(h));
  let linhas = 0;
  for (const f of 'abcde') for (const l of fs.readFileSync(`dados/eco/${f}.tsv`, 'utf8').trim().split(/\r?\n/).slice(1)) {
    const [eco, nome, pgn] = l.split('\t'); linhas++;
    const sans = pgn.split(/\s+/).filter(x => !/^\d+\./.test(x));
    const j = new Chess(); let h = hashPos(j.fen());
    for (const s of sans) { const n = no(h, j.fen()), san = j.move(s).san; n.m.set(san, (n.m.get(san) || 0) + 1); h = hashPos(j.fen()); no(h, j.fen()); }
    const k = `${eco}|${nome}`; let i = vistos.get(k);
    if (i === undefined) { i = nomes.length; vistos.set(k, i); nomes.push([eco, traduzir(nome), nome, sans.join(' ')]); }
    else if (sans.join(' ').length < nomes[i][3].length) nomes[i][3] = sans.join(' ');
    no(h).n = i;
  }

  for (const f of fensV) no(hashPos(f), f);

  // O que custaria caro calcular a cada abertura do app já vai pronto: as posições das aulas e das partidas (só o
  // identificador), o desenho da miniatura, a abertura de cada partida e a aula mais próxima dela.
  const aulasEm = new Map();
  aulas.forEach((a, ia) => {
    a.linhas.forEach((l, il) => {
      const j = new Chess(), fens = [j.fen()]; for (const x of l.lances) { j.move(x.san); fens.push(j.fen()); }
      const hs = fens.map(hashPos); l.hs = hs.join(' ');
      if (!il) a.fen = fens[Math.min(fens.length - 1, 8)];
      hs.forEach((h, i) => { if (i < 2) return; if (!aulasEm.has(h)) aulasEm.set(h, [ia, il, i]); });
    });
  });
  for (const p of partidas) {
    const hs = p.fens.slice(0, 41).map(hashPos), n = p.fens.length;
    p.hs = hs.slice(4).join(' '); p.fim = p.fens.at(-1);
    p.ab = -1; for (let i = hs.length - 1; i >= 0 && p.ab < 0; i--) p.ab = pos.get(hs[i])?.n ?? -1;
    for (let i = Math.min(n - 1, 40); i >= 2 && !p.au; i--) if (aulasEm.has(hs[i])) p.au = aulasEm.get(hs[i]);
  }
  const ordenar = n => [...n.m].sort((a, b) => b[1] - a[1]);
  // Lances que ligam uma posição do livro a outra: os do livro, na mesma ordem dele, e os que só valem por transposição.
  const indice = new Map([...pos.keys()].map((h, i) => [h, i]));
  const ligacoes = [...pos.values()].map(n => {
    const daqui = new Map(new Chess(n.fen).moves({ verbose: true }).map(m => [m.san, { uci: m.lan, para: indice.get(hashPos(m.after)) }]));
    const sans = ordenar(n).map(([s]) => s), outros = [...daqui.keys()].filter(s => !n.m.has(s) && daqui.get(s).para !== undefined);
    return [...sans, ...outros].map(s => { const x = daqui.get(s); return `${x.uci}:${x.para.toString(36)}`; }).join(' ');
  }).join('\n');
  const livro = [...pos].map(([h, n]) => `${h}|${n.n < 0 ? '' : n.n}|${ordenar(n).map(([s, c]) => `${s}:${c}`).join(' ')}`).join('\n');
  const mapa = criarMapa(livro, ligacoes);
  // Tudo o que nasce da abertura, por qualquer lance do livro.
  const nasce = a => { const f = a.hs.map(h => mapa.indice.get(h)), v = new Set(f); for (const i of f) for (const x of mapa.filhos[i]) if (!v.has(x.para)) { v.add(x.para); f.push(x.para); } const hs = [...mapa.indice.keys()]; return new Set([...v].map(i => hs[i])); };
  const fora = variantes.flatMap(a => [a, ...a.vs].filter(v => v.hs.some(h => !nasce(a).has(h))).map(v => `variantes.txt: ${a.nome}, ${v.nome}: a posição não está no livro ou não nasce da abertura`));
  if (fora.length) { console.error(fora.join('\n')); process.exit(1); }
  const taticas = JSON.parse(fs.readFileSync('taticas/taticas.json', 'utf8'));
  return { aulas, partidas, nomes, livro, ligacoes, variantes, linhas, taticas };
}

const b64 = p => fs.readFileSync(p).toString('base64');
const fonte = (fam, pac, peso) => `@font-face{font-family:'${fam}';font-weight:${peso};font-display:swap;src:url(data:font/woff2;base64,${b64(`node_modules/@fontsource/${pac}/files/${pac}-latin-${peso}-normal.woff2`)}) format('woff2')}`;
const pecas = fs.readdirSync('dados/pecas').map(f => `.p-${f.slice(0, 2)}{background-image:url(data:image/svg+xml;base64,${b64(`dados/pecas/${f}`)})}`).join('\n');
const css = [fonte('Alegreya', 'alegreya', 400), fonte('Alegreya', 'alegreya', 700), fonte('Alegreya Sans', 'alegreya-sans', 400), fonte('Alegreya Sans', 'alegreya-sans', 500), fonte('Alegreya Sans', 'alegreya-sans', 700), pecas, fs.readFileSync('src/estilo.css', 'utf8')].join('\n');

// Endereço da sincronização. Sem servidor/endereco.txt o app sai sem ela. Para testar: SINCRONIA e SAIDA no ambiente.
const servidor = process.env.SINCRONIA || (fs.existsSync('servidor/endereco.txt') ? fs.readFileSync('servidor/endereco.txt', 'utf8').trim() : '');
const saida = process.env.SAIDA || 'laboratorio.html';
const js = (await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, write: false, format: 'iife', target: 'es2021', define: { __SERVIDOR__: JSON.stringify(servidor) }, charset: 'utf8', loader: { '.wav': 'base64' } })).outputFiles[0].text;
const seguro = s => s.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
const html = `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Laboratório de Aberturas</title>
<link rel="icon" href="data:image/svg+xml;base64,${b64('dados/pecas/wN.svg')}">
<link rel="manifest" href="manifest.webmanifest"><meta name="theme-color" content="#23291f"><link rel="apple-touch-icon" href="icones/icone-192.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Aberturas">
<style>${css}</style></head><body><div id="app"></div>
<script type="application/json" id="dados">${JSON.stringify(dados).replace(/</g, '\\u003c')}</script>
<script type="text/plain" id="motor-js">${b64('motor/stockfish-19-lite-single.js')}</script>
<script type="text/plain" id="motor-wasm">${b64('motor/stockfish-19-lite-single.wasm')}</script>
<script>${seguro(js)}</script>
<script>if ('serviceWorker' in navigator && location.protocol === 'https:' && location.hostname.endsWith('github.io')) navigator.serviceWorker.register('sw.js').catch(() => {});</script></body></html>`;
fs.writeFileSync(saida, html);
console.log(`${saida}: ${(html.length / 1e6).toFixed(1)} MB. ${aulas.length} aulas, ${partidas.length} partidas, ${dados.taticas.length} táticas, ${linhas} linhas na base, ${nomes.length} nomes, ${dados.livro.split('\n').length} posições.`);

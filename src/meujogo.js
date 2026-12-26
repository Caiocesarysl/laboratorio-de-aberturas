// Meu Jogo: importa as partidas públicas do usuário (Lichess ou Chess.com), guarda neste aparelho
// e compara cada partida com as linhas das aulas.
import { Chess } from 'chess.js';
import { hashPos } from './hash.mjs';
import { aulas, nomes, nomeAtual, totalLinhas, consultar } from './livro.js';
import { cp, chance, Analista } from './analista.js';
import { classificar } from './revisao.mjs';
import { minhas } from './minhas.js';

const CHAVE = 'laboratorio-meu-jogo';
const INICIAL = new Chess().fen();
// Muda quando as aulas ou a base de nomes mudam: aí a análise guardada é refeita.
const VERSAO = `2.${aulas.length}.${aulas.reduce((n, a) => n + a.linhas.reduce((m, l) => m + l.lances.length, 0), 0)}.${nomes.length}.${totalLinhas}`;

// Árvore das aulas: posição -> lance -> onde ele aparece numa linha (para abrir a aula naquele ponto).
const arvore = new Map();
for (const a of aulas) for (const l of a.linhas) l.lances.forEach((x, i) => {
  const h = l.h[i]; if (!arvore.has(h)) arvore.set(h, new Map());
  const no = arvore.get(h); if (!no.has(x.san)) no.set(x.san, { l, i });
});
// O mesmo, com as linhas que você montou, separadas pela cor em que você as joga. Refeito quando elas mudam.
let suas = null;
function arvoreSua(cor) {
  const ls = minhas(); if (suas?.ls === ls) return suas[cor];
  suas = { ls, w: new Map(), b: new Map() };
  for (const l of ls) l.lances.forEach((x, i) => { const a = suas[l.lado], h = l.h[i]; if (!a.has(h)) a.set(h, new Map()); if (!a.get(h).has(x.san)) a.get(h).set(x.san, { l, i }); });
  return suas[cor];
}
const versao = () => `${VERSAO}|${hashPos(minhas().map(l => l.chave).join(','))}`;

// ---------- Guardar ----------
export function carregar() {
  try { return JSON.parse(localStorage.getItem(CHAVE)); } catch { return null; }
}
export function guardar(d) {
  try { localStorage.setItem(CHAVE, JSON.stringify(d)); return true; } catch { return false; }
}
export const apagar = () => localStorage.removeItem(CHAVE);

// ---------- Importar ----------
const RITMO = { ultraBullet: 'bullet', bullet: 'bullet', blitz: 'blitz', rapid: 'rapida', classical: 'classica', correspondence: 'correspondencia', daily: 'correspondencia' };
const EMPATE_CC = ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'];

function deLichess(g, u) {
  if (g.variant !== 'standard' || g.initialFen || !g.moves || ['created', 'started', 'aborted', 'noStart', 'unknownFinish'].includes(g.status)) return null;
  const w = g.players.white, b = g.players.black, cor = w.user?.id === u ? 'w' : b.user?.id === u ? 'b' : null; if (!cor) return null;
  const eu = cor === 'w' ? w : b, ele = cor === 'w' ? b : w;
  return { id: `li-${g.id}`, url: `https://lichess.org/${g.id}${cor === 'b' ? '/black' : ''}`, data: g.createdAt, ritmo: RITMO[g.speed] || 'blitz', cor,
    adv: ele.user?.name || (ele.aiLevel ? `Stockfish nível ${ele.aiLevel}` : 'Anônimo'), elo: eu.rating, eloAdv: ele.rating,
    res: !g.winner ? 'e' : g.winner === (cor === 'w' ? 'white' : 'black') ? 'v' : 'd', sans: g.moves };
}

function deChesscom(g, u) {
  if (g.rules !== 'chess' || (g.initial_setup && g.initial_setup !== INICIAL)) return null;
  const cor = g.white.username.toLowerCase() === u ? 'w' : g.black.username.toLowerCase() === u ? 'b' : null; if (!cor) return null;
  const eu = cor === 'w' ? g.white : g.black, ele = cor === 'w' ? g.black : g.white;
  const corpo = g.pgn.slice(g.pgn.indexOf('\n\n') + 2).replace(/\{[^}]*\}/g, ' ').replace(/\d+\.(\.\.)?/g, ' ').replace(/\$\d+/g, ' ');
  const sans = corpo.split(/\s+/).filter(t => t && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t)).join(' ');
  if (!sans) return null;
  return { id: `cc-${g.uuid || g.url}`, url: g.url, data: g.end_time * 1000, ritmo: RITMO[g.time_class] || g.time_class, cor, adv: ele.username, elo: eu.rating, eloAdv: ele.rating,
    res: eu.result === 'win' ? 'v' : EMPATE_CC.includes(eu.result) ? 'e' : 'd', sans };
}

async function lichess(usuario, max, aviso, desde = 0) {
  const u = usuario.toLowerCase();
  const r = await fetch(`https://lichess.org/api/games/user/${encodeURIComponent(u)}?max=${max}&moves=true&opening=false&clocks=false&evals=false${desde ? `&since=${desde}` : ''}`, { headers: { Accept: 'application/x-ndjson' } });
  if (r.status === 404) throw new Error(`Não existe usuário "${usuario}" no Lichess.`);
  if (r.status === 429) throw new Error('O Lichess pediu uma pausa. Espere um minuto e tente de novo.');
  if (!r.ok) throw new Error(`O Lichess respondeu com um erro (${r.status}). Tente de novo mais tarde.`);
  const leitor = r.body.getReader(), dec = new TextDecoder(), out = []; let buf = '', lidas = 0;
  for (;;) {
    const { done, value } = await leitor.read(); if (done) break;
    buf += dec.decode(value, { stream: true }); let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const s = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!s) continue;
      const g = deLichess(JSON.parse(s), u); lidas++; if (g) out.push(g); aviso(lidas);
    }
  }
  return out;
}

async function chesscom(usuario, max, aviso) {
  const u = usuario.toLowerCase(), base = `https://api.chess.com/pub/player/${encodeURIComponent(u)}`;
  const r = await fetch(`${base}/games/archives`);
  if (r.status === 404) throw new Error(`Não existe usuário "${usuario}" no Chess.com.`);
  if (!r.ok) throw new Error(`O Chess.com respondeu com um erro (${r.status}). Tente de novo mais tarde.`);
  const meses = (await r.json()).archives.reverse(), out = [];
  for (const url of meses) {
    const m = await fetch(url); if (!m.ok) continue;
    for (const g of (await m.json()).games.reverse()) { const x = deChesscom(g, u); if (x) out.push(x); if (out.length >= max) break; }
    aviso(out.length); if (out.length >= max) break;
  }
  return out;
}

// Só as partidas recentes de uma conta já importada. Volta dois dias antes da última guardada, para não perder as que
// terminaram depois de outra mais nova.
export async function buscarNovas(d) {
  const ultima = Math.max(...d.partidas.map(g => g.data)), desde = ultima - 2 * 864e5, u = d.usuario.toLowerCase();
  if (d.site === 'lichess') return lichess(d.usuario, d.max || 200, () => {}, desde);
  const out = [], hoje = new Date(); let a = hoje.getUTCFullYear(), m = hoje.getUTCMonth();
  // O Chess.com entrega um mês por vez: do atual para trás, até o da última partida (no máximo três).
  for (let n = 0; n < 3 && Date.UTC(a, m + 1, 1) > desde; n++) {
    const r = await fetch(`https://api.chess.com/pub/player/${encodeURIComponent(u)}/games/${a}/${String(m + 1).padStart(2, '0')}`, { cache: 'no-cache' });
    if (r.ok) for (const g of (await r.json()).games) { const x = deChesscom(g, u); if (x && x.data >= desde) out.push(x); }
    else if (r.status !== 404) throw new Error(`O Chess.com respondeu com um erro (${r.status}).`);
    if (--m < 0) { m = 11; a--; }
  }
  return out;
}
// Põe na conta aberta as partidas que ainda não estavam nela e as marca como novas. Devolve quantas entraram.
export function acrescentar(d, lista) {
  const tem = new Set(d.partidas.map(g => g.id)), novas = lista.filter(g => !tem.has(g.id) && tem.add(g.id)); if (!novas.length) return 0;
  atualizarAnalise(d);
  d.partidas = [...novas.map(g => ({ ...g, d: analisar(g) })), ...d.partidas].sort((a, b) => b.data - a.data).slice(0, LIMITE_GUARDADAS);
  d.novas = [...novas.map(g => g.id), ...(d.novas || [])]; return novas.length;
}
// Guarda a revisão de uma partida sem passar por cima do que mudou enquanto ela era analisada.
export function guardarRevisao(g) { const d = carregar(), x = d?.partidas.find(y => y.id === g.id); if (x) { x.rv = g.rv; guardar(d); } }

export async function importar(site, usuario, max, aviso = () => {}) {
  usuario = usuario.trim();
  if (!/^[A-Za-z0-9_-]{2,30}$/.test(usuario)) throw new Error('Esse nome de usuário não parece válido. Use só letras, números, - e _.');
  const partidas = await (site === 'lichess' ? lichess : chesscom)(usuario, max, aviso);
  if (!partidas.length) throw new Error('Nenhuma partida de xadrez normal encontrada para esse usuário.');
  partidas.sort((a, b) => b.data - a.data);
  return { site, usuario, quando: Date.now(), max, versao: versao(), partidas: partidas.map(g => ({ ...g, d: analisar(g) })) };
}

// Junta uma importação nova com as partidas que já estavam aqui: as antigas continuam (com os exercícios delas) e a
// análise e a revisão já feitas não se perdem. Devolve quantas partidas são novas.
const LIMITE_GUARDADAS = 2000;
export function juntar(velho, novo) {
  const antes = new Map(velho.partidas.map(g => [g.id, g])), ids = []; let novas = 0;
  for (const g of novo.partidas) { const v = antes.get(g.id); if (!v) { novas++; ids.push(g.id); continue; } if (v.e) g.e = v.e; if (v.rv) g.rv = v.rv; antes.delete(g.id); }
  novo.partidas = [...novo.partidas, ...antes.values()].sort((a, b) => b.data - a.data).slice(0, LIMITE_GUARDADAS);
  novo.novas = [...ids, ...(velho.novas || [])]; return novas;
}
// Guarda; se não couber no navegador, solta as partidas mais antigas até caber (sem passar do tamanho da importação).
export function guardarCabendo(d) {
  while (!guardar(d)) { if (d.partidas.length <= (d.max || 200)) return false; d.partidas = d.partidas.slice(0, Math.max(d.max || 200, d.partidas.length - 100)); }
  return true;
}

// Refaz a análise guardada se as aulas mudaram desde a importação.
export function atualizarAnalise(dados) {
  const v = versao(); if (dados.versao === v) return false;
  // Se só as suas linhas mudaram, o nome da abertura e os lances já guardados continuam valendo: falta rever onde cada partida sai.
  const so = String(dados.versao).split('|')[0] === VERSAO, visto = new Map();
  dados.partidas.forEach(g => { g.d = (so && g.d && rever(g, visto)) || analisar(g); }); dados.versao = v; return true;
}

// ---------- Analisar ----------
// Para cada partida: abertura jogada, até onde seguiu as aulas e quem saiu primeiro.
function rever(g, visto) {
  const { fens, saida, aula, n } = seguir(g, true, visto), d = g.d, fim = saida || { tipo: 'fim', k: n };
  return fens && fim.k < d.u.split(' ').length ? { ...d, saida: fim, aula } : null;
}
function analisar(g) {
  const { fens, ucis, saida, aula } = seguir(g), ab = nomeAtual(fens.slice(0, 25));
  return { ab: ab ? [ab[0], ab[1]] : null, u: ucis.join(' '), saida: saida || { tipo: 'fim', k: ucis.length }, aula };
}
// Joga a abertura até alguém sair das linhas. curto: para nesse ponto. visto: lances já calculados em outras partidas.
function seguir(g, curto = false, visto = new Map()) {
  const sans = g.sans.split(' '), fens = [INICIAL], ucis = [];
  const minha = k => (k % 2 === 0) === (g.cor === 'w');
  const mover = (fen, s) => { const c = `${fen}|${s}`; let r = visto.get(c); if (!r) { const j = new Chess(fen), m = j.move(s); visto.set(c, r = { san: m.san, lan: m.lan, fen: j.fen(), h: hashPos(fen) }); } return r; };
  const ref = x => x && { a: x.l.aula.id, l: x.l.chave || x.l.aula.linhas.indexOf(x.l), i: x.i };
  let saida = null, aula = null; const sua = arvoreSua(g.cor);
  for (let k = 0; k < Math.min(sans.length, 40); k++) {
    let m; try { m = mover(fens[k], sans[k]); } catch { break; }
    if (!saida) {
      const h = m.h, meu = sua.get(h), daAula = arvore.get(h);
      // Na sua vez, vale primeiro o que você decidiu jogar; os lances do adversário contam se estiverem em qualquer das duas.
      const no = meu && (minha(k) || !daAula) ? meu : meu ? new Map([...daAula, ...meu]) : daAula;
      if (!no) saida = { tipo: 'fim', k };
      else if (!no.has(m.san)) saida = { tipo: minha(k) ? 'meu' : 'adv', k, h, fen: fens[k], san: m.san, esperado: [...no].map(([san, x]) => ({ san, ref: ref(x) })) };
      else aula = daAula?.get(m.san) || aula;
    }
    ucis.push(m.lan); fens.push(m.fen);
    if (saida && (curto || k >= 24)) break;
  }
  return { fens, ucis, saida, aula: ref(aula), n: ucis.length };
}

// Lances em UCI da partida inteira, para abrir no laboratório.
export function ucisCompletos(g) {
  const j = new Chess(), r = [];
  for (const s of g.sans.split(' ')) { try { r.push(j.move(s).lan); } catch { break; } }
  return r;
}

// ---------- Estatísticas ----------
const pontos = v => v.reduce((n, g) => n + (g.res === 'v' ? 1 : g.res === 'e' ? .5 : 0), 0);
export const placar = v => ({ n: v.length, v: v.filter(g => g.res === 'v').length, e: v.filter(g => g.res === 'e').length, d: v.filter(g => g.res === 'd').length, pct: v.length ? Math.round(pontos(v) / v.length * 100) : 0 });

export function resumo(lista) {
  // Desvios meus e do adversário, agrupados pela posição e pelo lance jogado.
  const agrupar = tipo => {
    const m = new Map();
    for (const g of lista) {
      const s = g.d.saida; if (s.tipo !== tipo) continue;
      const k = `${s.h}|${s.san}`; if (!m.has(k)) m.set(k, { ...s, cor: g.cor, jogos: [] });
      m.get(k).jogos.push(g);
    }
    return [...m.values()].map(x => ({ ...x, placar: placar(x.jogos) }))
      .sort((a, b) => b.jogos.length - a.jogos.length || a.placar.pct - b.placar.pct);
  };
  // Aberturas por cor: família do nome (antes dos dois-pontos).
  const aberturas = cor => {
    const m = new Map();
    for (const g of lista) {
      if (g.cor !== cor) continue;
      const nome = g.d.ab ? g.d.ab[1].split(':')[0] : 'Abertura sem nome';
      if (!m.has(nome)) m.set(nome, { nome, jogos: [], aulas: new Map() });
      const x = m.get(nome); x.jogos.push(g);
      if (g.d.aula) { const k = `${g.d.aula.a}/${g.d.aula.l}`; x.aulas.set(k, (x.aulas.get(k) || 0) + 1); }
    }
    return [...m.values()].map(x => ({ ...x, placar: placar(x.jogos), aula: [...x.aulas].sort((a, b) => b[1] - a[1])[0]?.[0] }))
      .sort((a, b) => b.jogos.length - a.jogos.length);
  };
  const teoria = lista.map(g => g.d.saida.k);
  return {
    geral: placar(lista), brancas: placar(lista.filter(g => g.cor === 'w')), negras: placar(lista.filter(g => g.cor === 'b')),
    meus: agrupar('meu'), adv: agrupar('adv'), abB: aberturas('w'), abN: aberturas('b'),
    teoriaMedia: teoria.length ? teoria.reduce((a, b) => a + b, 0) / teoria.length : 0,
  };
}

// ---------- O que jogam contra você ----------
// Nesta posição, com você de `cor`, que lances os seus adversários já fizeram? A posição é reconhecida pelos lances de
// cada lado, em qualquer ordem, o que junta as transposições sem precisar rejogar as partidas.
const semSinal = s => s.replace(/[+#]/g, '');
const lancesDe = (sans, k) => { const l = [[], []]; for (let i = 0; i < k; i++) l[i % 2].push(semSinal(sans[i])); return `${l[0].sort().join(' ')}|${l[1].sort().join(' ')}`; };
export function lancesContra(dados, sans, cor, limite = 40) {
  const k = sans.length; if (k >= limite || (k % 2 === 0) === (cor === 'w')) return [];
  const alvo = lancesDe(sans, k), m = new Map();
  for (const g of dados.partidas) {
    if (g.cor !== cor) continue; const s = g.sans.split(' ', k + 1); if (s.length <= k || lancesDe(s, k) !== alvo) continue;
    const l = semSinal(s[k]); m.set(l, [...(m.get(l) || []), g]);
  }
  return [...m].map(([san, jogos]) => ({ san, n: jogos.length, placar: placar(jogos) })).sort((a, b) => b.n - a.n);
}

// ---------- Erros com o Stockfish ----------
// Um lance do usuário vira exercício quando a chance de vitória cai 10 pontos ou mais (15+ é erro grave),
// a partir do 4º lance e desde que a posição antes do lance ainda não estivesse perdida.
export const ANALISE = 2;
const PROF = 10, CONFIRMA = 14, INICIO = 6, LIMITE = 120;
export async function procurarErros(g, analista, aviso = () => {}, cancelado = () => false) {
  const j = new Chess(), fens = [j.fen()], lances = [];
  for (const s of g.sans.split(' ')) { try { lances.push(j.move(s)); fens.push(j.fen()); } catch { break; } }
  const fim = Math.min(lances.length, LIMITE), av = [];
  for (let k = INICIO; k <= fim; k++) {
    if (cancelado()) return null;
    av[k] = await analista.avaliar(fens[k], PROF); aviso(k - INICIO + 1, fim - INICIO + 1);
  }
  const minha = k => (k % 2 === 0) === (g.cor === 'w'), erros = [];
  // Triagem rápida em profundidade 10; cada suspeito é confirmado em profundidade 14
  // (conferido contra profundidade 18: tira os falsos positivos perto do limite).
  const perda = (a, b) => { const antes = chance(cp(a)), depois = chance(-cp(b)); return { antes, depois, perda: antes - depois }; };
  for (let k = INICIO; k < fim; k++) {
    if (!minha(k) || !av[k].melhor || lances[k].lan === av[k].melhor) continue;
    const r = perda(av[k], av[k + 1]); if (r.perda < 10 || r.antes < 10) continue;
    if (cancelado()) return null;
    const a = await analista.avaliar(fens[k], CONFIRMA), b = await analista.avaliar(fens[k + 1], CONFIRMA), c = perda(a, b);
    if (c.perda < 10 || c.antes < 10 || !a.melhor || lances[k].lan === a.melhor) continue;
    erros.push({ k, fen: fens[k], jogado: lances[k].san, uci: lances[k].lan, melhor: a.melhor, linha: a.pv.slice(0, 6),
      refut: b.melhor, antes: Math.round(c.antes), depois: Math.round(c.depois), grave: c.perda >= 15 });
  }
  return { v: ANALISE, erros };
}

// Exercícios: um por erro, com a partida de origem.
export const exercicios = dados => dados.partidas.flatMap(g => (g.e?.erros || []).map(e => ({ ...e, g, id: `erro/${g.id}/${e.k}` })));
export const fase = k => k < 24 ? 'abertura' : k < 60 ? 'meio-jogo' : 'final';

// ---------- Revisão da partida (estilo Chess.com) ----------
// Mesma classificação das partidas históricas (src/revisao.mjs), com o Stockfish do navegador:
// profundidade 12, dois melhores lances por posição, da posição inicial ao fim.
export const REVISAO = 2;
export const idRota = id => id.replace(/[^\w-]/g, '_');
export async function revisarPartida(g, aviso = () => {}, cancelado = () => false) {
  if (g.rv?.v === REVISAO) return g.rv;
  const j = new Chess(), fens = [j.fen()], mvs = [];
  for (const s of g.sans.split(' ')) { try { mvs.push(j.move(s)); fens.push(j.fen()); } catch { break; } }
  const analista = new Analista({ linhas: 2 }), av = [];
  try {
    for (let k = 0; k <= mvs.length; k++) {
      if (cancelado()) return null;
      const r = await analista.avaliar(fens[k], 12);
      av[k] = { melhor: r.melhor, n1: cp(r), segundo: r.segundo?.uci, n2: r.segundo ? cp(r.segundo) : undefined }; aviso(k + 1);
    }
  } finally { analista.fechar(); }
  const r = classificar(fens, mvs, av, k => !!consultar(fens[k])?.lances.some(x => x.san === mvs[k].san));
  const san = (fen, uci) => { try { return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san; } catch { return uci; } };
  const melhores = {};
  for (const [k, u] of Object.entries(r.melhores)) if ('IRPC'.includes(r.classes[k])) melhores[k] = [san(fens[k], u), Math.round(r.pares[k][0]), Math.round(r.pares[k][1])];
  for (const [k, u] of Object.entries(r.alternativas)) melhores[k] = [san(fens[k], u), Math.round(r.pares[k][0]), Math.round(chance(av[k].n2))];
  g.rv = { v: REVISAO, classes: r.classes, serie: r.serie.map(x => x === null ? null : Math.round(x)), precisao: r.precisao, melhores };
  return g.rv;
}

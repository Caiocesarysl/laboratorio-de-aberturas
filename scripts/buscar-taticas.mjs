// Monta taticas/taticas.json: golpes curtos da base de quebra-cabeças do Lichess (domínio público, CC0) que nasceram
// das aberturas das aulas, entre o 4º e o 11º lance. Lê a cópia que o próprio Lichess publica no Hugging Face.
// Só precisa rodar de novo para trocar a seleção. As respostas ficam em .cache/taticas/ e não são pedidas duas vezes.
// As aulas que já têm golpes ficam como estão, porque o progresso do usuário está preso a eles; "tudo" escolhe todos de novo.
//   node scripts/buscar-taticas.mjs [por aula] [tudo]
import fs from 'node:fs';
import { Chess } from 'chess.js';
import { lerAulas } from './ler-aulas.mjs';

const POR_AULA = +process.argv[2] || 20, LANCES = [4, 5, 6, 7, 8, 9, 10, 11], POR_VEZ = 4;
const atuais = process.argv[3] === 'tudo' ? [] : JSON.parse(fs.readFileSync('taticas/taticas.json', 'utf8')), usados = new Set(atuais.map(t => t.id));
// Quais nomes de abertura (na forma do Lichess) pertencem a cada aula. A primeira aula que casar fica com o golpe.
const DE = [
  ['siciliana-bispo-f4', /^Sicilian_Defense_(Grand_Prix|McDonnell|Bowdler)/], ['moderna', /^Modern_Defense/], ['bispo', /^Bishops_Opening/], ['owen-nimzowitsch', /^(Owen_Defense|Nimzowitsch_Defense)/],
  ['jobava', /^(Rapport-Jobava_System|Queens_Pawn_Game_(Chigorin|Veresov|Levitsky)|Richter-Veresov)/], ['trompowsky', /^Trompowsky_Attack/],
  ['anti-siciliana', /^Sicilian_Defense_(Alapin|Smith-Morra|Closed|Grand_Prix|McDonnell|Moscow|Bowdler|Wing_Gambit|Mongoose)/], ['siciliana', /^Sicilian_Defense/],
  ['petroff', /^Russian_Game/], ['philidor', /^Philidor_Defense/], ['letao', /^(Latvian_Gambit|Kings_Knight_Opening_Latvian)/], ['italiana', /^Italian_Game/], ['ruy-lopez', /^Ruy_Lopez/], ['escocesa', /^Scotch_Game/],
  ['quatro-cavalos', /^(Four_Knights_Game|Three_Knights)/], ['viena', /^Vienna_Game/], ['gambito-do-rei', /^Kings_Gambit/], ['gambito-dinamarques', /^(Danish_Gambit|Center_Game)/],
  ['francesa', /^French_Defense/], ['caro-kann', /^Caro-Kann_Defense/], ['escandinava', /^Scandinavian_Defense/], ['pirc', /^(Pirc_Defense|Modern_Defense)/], ['alekhine', /^Alekhine_Defense/],
  ['albin', /Albin_Countergambit/], ['londres', /London_System/], ['blackmar-diemer', /^(Blackmar-Diemer|Queens_Pawn_Game_Blackmar)/], ['budapeste', /Budapest/], ['eslava', /^(Slav_Defense|Semi-Slav_Defense)/],
  ['catala', /^Catalan_Opening/], ['nimzo-india', /^Nimzo-Indian_Defense/], ['india-da-dama', /^Queens_Indian_Defense/], ['india-do-rei', /^Kings_Indian_Defense/], ['grunfeld', /^Grunfeld_Defense/],
  ['benoni-benko', /^(Benoni_Defense|Benko_Gambit)/], ['holandesa', /^Dutch_Defense/], ['englund', /^Englund_Gambit/], ['gambito-da-dama', /^Queens_Gambit/], ['inglesa', /^English_Opening/],
  ['bird', /^Bird_Opening/], ['reti', /^(Reti_Opening|Kings_Indian_Attack|Zukertort_Opening)/],
];
const { aulas, erros } = lerAulas(); if (erros.length) throw new Error(erros.join('\n'));
fs.mkdirSync('.cache/taticas', { recursive: true });

async function pedir(lance, desde) {
  const arq = `.cache/taticas/${lance}-${desde}.json`; if (fs.existsSync(arq)) return JSON.parse(fs.readFileSync(arq, 'utf8'));
  const u = new URL('https://datasets-server.huggingface.co/filter');
  u.search = new URLSearchParams({ dataset: 'Lichess/chess-puzzles', config: 'default', split: 'train', offset: desde, length: 100, where: `"FEN" LIKE '% ${lance}' AND "NbPlays">3000 AND "Popularity">89 AND "Rating"<1800` });
  for (let t = 1; t <= 4; t++) {
    const r = await fetch(u, { signal: AbortSignal.timeout(25000) }).catch(() => null);
    if (r?.ok) {
      const x = await r.json(), v = { total: x.num_rows_total, v: x.rows.map(({ row: p }) => ({ id: p.PuzzleId, f: p.FEN, s: p.Moves, n: p.Rating, vezes: p.NbPlays, gosto: p.Popularity, temas: p.Themes, ab: p.OpeningTags || [] })) };
      fs.writeFileSync(arq, JSON.stringify(v)); return v;
    }
    await new Promise(ok => setTimeout(ok, r?.status === 429 ? 20000 : 2000 * t));
  }
  throw new Error(`sem resposta para o lance ${lance}, a partir de ${desde}`);
}

const paginas = [], todos = [];
for (const v of await Promise.all(LANCES.map(async l => [l, await pedir(l, 0)]))) { todos.push(...v[1].v); for (let d = 100; d < v[1].total; d += 100) paginas.push([v[0], d]); }
await Promise.all(Array.from({ length: POR_VEZ }, async () => { while (paginas.length) todos.push(...(await pedir(...paginas.shift())).v); }));
console.log(`${todos.length} quebra-cabeças lidos.`);

// Golpes que ensinam alguma coisa. Os outros rótulos do Lichess (fase, duração) não ajudam a explicar.
const GOLPES = ['smotheredMate', 'mateIn1', 'mateIn2', 'mateIn3', 'fork', 'discoveredAttack', 'discoveredCheck', 'doubleCheck', 'pin', 'skewer', 'trappedPiece', 'deflection', 'attraction', 'capturingDefender', 'intermezzo', 'xRayAttack', 'clearance', 'interference', 'sacrifice', 'attackingF2F7', 'hangingPiece', 'exposedKing', 'kingsideAttack', 'advancedPawn', 'promotion', 'defensiveMove', 'quietMove'];
const por = new Map(aulas.map(a => [a.id, new Map()]));
for (const p of todos) {
  if (usados.has(p.id)) continue;
  const aula = DE.find(([, r]) => p.ab.some(t => r.test(t)))?.[0], ucis = p.s.split(' '); if (!aula || ucis.length > 6) continue;
  const golpes = GOLPES.filter(g => p.temas.includes(g)); if (!golpes.length) continue;
  const j = new Chess(p.f); try { ucis.forEach(u => j.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })); } catch { continue; }
  por.get(aula).set(p.id, { ...p, golpes, vez: p.f.split(' ')[1] === 'w' ? 'b' : 'w', cedo: +p.f.split(' ')[5] });
}
const saida = [];
for (const a of aulas) {
  const tem = atuais.filter(t => t.a === a.id); if (tem.length) { saida.push(...tem); continue; }
  // Prefere os que nascem cedo e são do lado estudado, sem repetir demais o mesmo golpe.
  const nota = x => (x.vez === a.lado ? 6 : 0) - x.cedo + x.gosto / 10 + Math.log10(x.vezes), fila = [...por.get(a.id).values()].sort((x, y) => nota(y) - nota(x) || (x.id < y.id ? -1 : 1));
  const escolhidos = [], conta = {}, finais = new Set();
  for (const teto of [3, 5, 99]) for (const x of fila) {
    if (escolhidos.length >= POR_AULA) break; if (escolhidos.includes(x) || (conta[x.golpes[0]] || 0) >= teto || teto === 3 && x.vez !== a.lado) continue;
    // O mesmo golpe na mesma posição (só mudam os peões da ponta) não ensina duas vezes.
    const chave = `${x.s.split(' ').slice(0, 3).join(' ')}`; if (finais.has(chave)) continue; finais.add(chave);
    conta[x.golpes[0]] = (conta[x.golpes[0]] || 0) + 1; escolhidos.push(x);
  }
  escolhidos.sort((x, y) => x.n - y.n);
  for (const x of escolhidos) saida.push({ id: x.id, a: a.id, n: x.n, g: x.golpes.slice(0, 3), f: x.f, s: x.s });
  console.log(`${a.id}: ${escolhidos.length} de ${por.get(a.id).size} candidatos (${escolhidos.filter(x => x.vez === a.lado).length} do lado estudado)`);
}
fs.writeFileSync('taticas/taticas.json', `[\n${saida.map(x => JSON.stringify(x)).join(',\n')}\n]\n`);
console.log(`${saida.length} táticas gravadas.`);

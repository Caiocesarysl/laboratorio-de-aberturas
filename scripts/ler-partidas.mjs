// Lê partidas/*.txt: cabeçalho, contexto, ideia, lições, lances (validados com chess.js) e notas presas a lances.
// Formato de uma partida:
//   # id | Título | Brancas | Negras | Resultado | Ano | Evento | Grupo | w ou b (lado do estudo) | lance onde começa o "adivinhe"
//   contexto: ...
//   ideia: ...
//   licoes: lição 1 | lição 2
//   1. e4 e5 2. Nf3 ...            (lances em inglês; pode quebrar em várias linhas)
//   @ 12...Bxf2+ Comentário do lance (o lance escrito é conferido com o da partida)
// Partidas do acervo (partidas/acervo/) trazem só o cabeçalho e os lances, sem contexto, ideia, lições nem notas.
import fs from 'node:fs';
import { Chess } from 'chess.js';

const CAMPOS = ['contexto', 'ideia', 'licoes'];
const RESULTADOS = ['1-0', '0-1', '1/2-1/2'];

export function lerPartidas(pasta = 'partidas') {
  const erros = [], partidas = [];
  const arquivos = fs.readdirSync(pasta).filter(f => f.endsWith('.txt')).sort();
  if (fs.existsSync(`${pasta}/acervo`)) arquivos.push(...fs.readdirSync(`${pasta}/acervo`).filter(f => f.endsWith('.txt')).sort().map(f => `acervo/${f}`));
  for (const arq of arquivos) {
    let p = null, jogo = null;
    fs.readFileSync(`${pasta}/${arq}`, 'utf8').split(/\r?\n/).forEach((txt, i) => {
      const onde = `${arq}:${i + 1}`;
      if (!txt.trim()) return;
      if (txt.startsWith('# ')) {
        const [id, titulo, brancas, negras, resultado, ano, evento, grupo, lado, desde] = txt.slice(2).split('|').map(s => s.trim());
        if (!desde) erros.push(`${onde} cabeçalho incompleto`);
        if (!RESULTADOS.includes(resultado)) erros.push(`${onde} resultado inválido: ${resultado}`);
        if (!['w', 'b'].includes(lado)) erros.push(`${onde} lado deve ser w ou b`);
        if (partidas.some(x => x.id === id)) erros.push(`${onde} id repetido: ${id}`);
        p = { id, titulo, brancas, negras, resultado, ano: +ano, evento, grupo, lado, desde: +desde, lances: [] };
        partidas.push(p); jogo = new Chess();
        // Posições de cada lance, guardadas aqui para ninguém precisar rejogar a partida (não vão para o JSON).
        Object.defineProperty(p, 'fens', { value: [jogo.fen()], enumerable: false });
      } else if (!p) {
        erros.push(`${onde} texto antes do primeiro cabeçalho`);
      } else if (txt.startsWith('@ ')) {
        const m = txt.match(/^@ (\d+)(\.{1,3})\s*(\S+)\s+(.+)$/);
        if (!m) return erros.push(`${onde} nota mal escrita`);
        const k = (+m[1] - 1) * 2 + (m[2] === '...' ? 1 : 0), l = p.lances[k];
        if (!l) return erros.push(`${onde} ${p.id}: a partida não tem o lance ${m[1]}${m[2]}`);
        if (l.san !== m[3].replace(/[!?]+$/, '')) return erros.push(`${onde} ${p.id}: no lance ${m[1]}${m[2]} a partida tem ${l.san}, a nota diz ${m[3]}`);
        if (l.nota) erros.push(`${onde} ${p.id}: duas notas no mesmo lance`);
        l.nota = m[4];
      } else if (/^\d+\./.test(txt)) {
        for (const t of txt.split(/\s+/)) {
          if (!t || /^\d+\.+$/.test(t)) continue;
          try { const r = jogo.move(t); p.lances.push({ san: r.san, uci: r.lan }); p.fens.push(jogo.fen()); if (r.san !== t) erros.push(`${onde} ${p.id}: escrito ${t}, correto ${r.san}`); }
          catch { erros.push(`${onde} ${p.id}: lance ilegal ${t}`); break; }
        }
      } else {
        const c = txt.indexOf(':'), campo = txt.slice(0, c);
        if (!CAMPOS.includes(campo)) return erros.push(`${onde} campo desconhecido: ${campo}`);
        const v = txt.slice(c + 1).trim();
        p[campo] = campo === 'licoes' ? v.split('|').map(s => s.trim()) : v;
      }
    });
  }
  const vistas = new Map();
  for (const p of partidas) {
    if (!p.lances.length) erros.push(`${p.id}: sem lances`);
    p.comentada = !!p.contexto;
    if (p.comentada) { for (const c of CAMPOS) if (!p[c]) erros.push(`${p.id}: falta ${c}`); }
    else if (CAMPOS.some(c => p[c]) || p.lances.some(l => l.nota)) erros.push(`${p.id}: partida do acervo com comentários incompletos`);
    // Partidas repetidas (mesmos lances) não entram duas vezes.
    const k = p.lances.map(l => l.san).join(' ');
    if (vistas.has(k)) erros.push(`${p.id}: mesma partida que ${vistas.get(k)}`); else vistas.set(k, p.id);
    const ganhou = { '1-0': 'w', '0-1': 'b' }[p.resultado];
    if (ganhou && ganhou !== p.lado) erros.push(`${p.id}: o lado do estudo deveria ser o vencedor (${ganhou})`);
    if (p.desde < 1 || (p.desde - 1) * 2 >= p.lances.length) erros.push(`${p.id}: "desde" fora da partida`);
    // Mate no último lance precisa bater com o resultado.
    const j = new Chess(p.fens.at(-1));
    if (j.isCheckmate() && p.resultado !== (j.turn() === 'w' ? '0-1' : '1-0')) erros.push(`${p.id}: termina em mate, mas o resultado diz ${p.resultado}`);
  }
  return { partidas, erros };
}

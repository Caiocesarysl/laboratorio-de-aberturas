import { lerAulas } from './ler-aulas.mjs';
import { lerPartidas } from './ler-partidas.mjs';
const { aulas, erros } = lerAulas();
const linhas = aulas.flatMap(a => a.linhas);
console.log(`${aulas.length} aberturas, ${linhas.length} linhas, ${linhas.reduce((n, l) => n + l.lances.filter(x => x.nota).length, 0)} lances comentados`);
const { partidas, erros: errosP } = lerPartidas();
console.log(`${partidas.length} partidas históricas, ${partidas.reduce((n, p) => n + p.lances.filter(x => x.nota).length, 0)} notas`);
import fs from 'node:fs';
if (fs.existsSync('partidas/criticos.json')) {
  const c = JSON.parse(fs.readFileSync('partidas/criticos.json', 'utf8')), por = new Map(partidas.map(p => [p.id, p]));
  for (const [id, ms] of Object.entries(c)) {
    const p = por.get(id); if (!p) { errosP.push(`criticos.json: partida desconhecida ${id}`); continue; }
    for (const [k, t] of ms) if (!p.lances[k] || !'upeg'.includes(t)) errosP.push(`criticos.json: ${id}, lance ${k} inválido`);
  }
  console.log(`${Object.values(c).reduce((n, m) => n + m.length, 0)} momentos críticos em ${Object.keys(c).length} partidas`);
}
if (erros.length || errosP.length) { console.error([...erros, ...errosP].join('\n')); process.exit(1); }
console.log('Todos os lances são legais e todas as notas batem com a partida.');

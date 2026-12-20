import { lerAulas } from './ler-aulas.mjs';
import { lerPartidas } from './ler-partidas.mjs';
const { aulas, erros } = lerAulas();
const linhas = aulas.flatMap(a => a.linhas);
console.log(`${aulas.length} aberturas, ${linhas.length} linhas, ${linhas.reduce((n, l) => n + l.lances.filter(x => x.nota).length, 0)} lances comentados`);
const { partidas, erros: errosP } = lerPartidas();
console.log(`${partidas.length} partidas históricas, ${partidas.reduce((n, p) => n + p.lances.filter(x => x.nota).length, 0)} notas`);
if (erros.length || errosP.length) { console.error([...erros, ...errosP].join('\n')); process.exit(1); }
console.log('Todos os lances são legais e todas as notas batem com a partida.');

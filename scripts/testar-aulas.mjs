import { lerAulas } from './ler-aulas.mjs';
const { aulas, erros } = lerAulas();
const linhas = aulas.flatMap(a => a.linhas);
console.log(`${aulas.length} aberturas, ${linhas.length} linhas, ${linhas.reduce((n, l) => n + l.lances.filter(x => x.nota).length, 0)} lances comentados`);
if (erros.length) { console.error(erros.join('\n')); process.exit(1); }
console.log('Todos os lances são legais.');

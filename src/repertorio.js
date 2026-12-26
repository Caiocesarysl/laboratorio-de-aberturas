// Meu repertório: as linhas que você decidiu jogar, o que treinar delas e as respostas que ainda faltam.
import { aulas } from './livro.js';
import { minhas, sansDe } from './minhas.js';
import { idLinha, noRepertorio, registro, vencida, prefs } from './progresso.js';

const todas = aulas.flatMap(a => a.linhas), id = l => idLinha(l.aula, l), dentro = l => noRepertorio(id(l));
export const repertorio = lado => [...todas.filter(dentro), ...minhas()].filter(l => !lado || l.lado === lado);
// Com repertório escolhido, as revisões de hoje mostram só ele (dá para desligar na tela do repertório).
export const focado = () => prefs.foco !== false && (minhas().length > 0 || todas.some(dentro));
// O que treinar agora: primeiro as revisões do dia, depois as linhas que você ainda não treinou.
export const paraTreinar = () => { const r = repertorio(); return [...r.filter(l => vencida(id(l))), ...r.filter(l => !registro(id(l)))]; };

// Várias linhas costumam começar igual. No mesmo dia, o começo que você já jogou em outra não se repete: a linha abre no
// ponto em que ela se separa. Devolve em que lance começar (0 é o início).
export function inicioDoTreino(linha) {
  const hoje = new Date().setHours(0, 0, 0, 0), s = sansDe(linha); let k = 0;
  for (const l of repertorio(linha.lado)) {
    if (l === linha || !(registro(id(l))?.ult >= hoje)) continue;
    const o = sansDe(l); let i = 0; while (i < s.length && s[i] === o[i]) i++; k = Math.max(k, i);
  }
  let ultimo = s.length - 1; if ((ultimo % 2 === 0) !== (linha.lado === 'w')) ultimo--;
  k = Math.min(k, ultimo); return k < 2 ? 0 : k;
}

// Primeiros lances que o adversário pode escolher e se você já tem linha contra cada um. Só entram os que as aulas cobrem.
// De Negras, é o primeiro lance das Brancas; de Brancas, a resposta das Negras a cada primeiro lance que você joga.
export function cobertura(lado) {
  const tenho = repertorio(lado), do_lado = [...todas.filter(l => l.lado === lado), ...tenho.filter(l => l.chave)], san = (l, k) => sansDe(l)[k];
  const quadro = (linhas, tenho, k) => [...new Set(linhas.map(l => san(l, k)).filter(Boolean))].map(s => {
    const as = linhas.filter(l => san(l, k) === s);
    return { san: s, tem: tenho.filter(l => san(l, k) === s).length, aulas: [...new Set(as.map(l => l.aula))], n: as.length };
  }).sort((a, b) => b.n - a.n);
  if (lado === 'b') return [{ antes: null, respostas: quadro(do_lado, tenho, 0) }];
  return [...new Set(tenho.map(l => san(l, 0)))].map(p => ({ antes: p, respostas: quadro(do_lado.filter(l => san(l, 0) === p), tenho.filter(l => san(l, 0) === p), 1) })).filter(q => q.respostas.length);
}

// Pontos de partida para quem ainda não escolheu nada: uma abertura de Brancas e uma resposta para cada primeiro lance.
export const PRONTOS = [
  { nome: 'Para começar', texto: 'Desenvolvimento rápido e ideias claras.', aulas: ['italiana', 'caro-kann', 'eslava'] },
  { nome: 'Jogo sólido', texto: 'O mesmo esquema quase sempre, com pouco risco.', aulas: ['londres', 'francesa', 'nimzo-india'] },
  { nome: 'Jogo de ataque', texto: 'Posições abertas e reis em perigo.', aulas: ['gambito-do-rei', 'siciliana', 'india-do-rei'] },
];
export const linhasDe = ids => ids.flatMap(i => { const a = aulas.find(x => x.id === i); return a ? a.linhas.filter(l => l.lado === a.lado) : []; });

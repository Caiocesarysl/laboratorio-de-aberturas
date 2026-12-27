import { catalogo } from './telas/catalogo.js';
import { telaAula } from './telas/aula.js';
import { telaTreino } from './telas/treino.js';
import { telaExplorar } from './telas/explorar.js';
import { listaPartidas, telaPartida, telaAdivinhe } from './telas/partidas.js';
import { telaMeuJogo } from './telas/meujogo.js';
import { telaExercicios } from './telas/exercicios.js';
import { telaJogar } from './telas/jogar.js';
import { telaRevisao } from './telas/revisao.js';
import { telaRepertorio } from './telas/repertorio.js';
import { telaTaticas } from './telas/taticas.js';
import { telaFinais } from './telas/finais.js';
import { abrirAjustes, aplicarTema } from './telas/ajustes.js';
import { prefs, salvarPref } from './progresso.js';
import { procurarNovas } from './ultimas.js';
import { iniciar } from './sincronia.js';
import { tocar } from './som.js';
import { alternar, conferir } from './telacheia.js';

// Menu: cada seção tem um desenho, usado na barra de baixo do celular.
const SECOES = [
  ['aula', '#/', 'Aulas', 'M12 6.500C10 5 7 4.500 3.500 4.500v13.500c3.500 0 6.500.500 8.500 2 2-1.500 5-2 8.500-2V4.500C17 4.500 14 5 12 6.500zM12 6.500V20'],
  ['explorar', '#/explorar', 'Laboratório', 'M9.500 3.500h5M10.500 3.500v6L5 18.500c-.700 1.200 0 2 1.200 2h11.600c1.200 0 1.900-.800 1.200-2l-5.500-9v-6M7.800 14.500h8.400'],
  ['jogar', '#/jogar', 'Jogar', 'M12 3.500a3.200 3.200 0 1 1 0 6.400 3.200 3.200 0 0 1 0-6.400zM8.500 9.900h7M10.300 9.900c0 3.200-.800 5-2.800 7.100h9c-2-2.100-2.800-3.900-2.800-7.100M6 20.500V17h12v3.500z'],
  ['partidas', '#/partidas', 'Partidas', 'M4 8l4 4 4-7 4 7 4-4-1.500 9h-13zM5.500 20.500h13'],
  ['meu-jogo', '#/meu-jogo', 'Meu Jogo', 'M4 4v16h16M7.500 15.500l4-4.500 3 2.500 5-6.500'],
];
const desenho = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
// O app Android informa o tamanho de letra do sistema. Aplicado na raiz, botões e margens crescem junto com o texto.
const letra = window.AppAndroid?.escalaDoTexto?.();
if (letra > 1) document.documentElement.style.fontSize = `${Math.min(letra, 1.15) * 100}%`;
const app = document.getElementById('app');
app.innerHTML = `<header class="topo"><a class="marca" href="#/"><i class="p-wN"></i><span><span>Laboratório de </span>Aberturas</span></a>
  <nav aria-label="Seções">${SECOES.map(([r, h, n, p]) => `<a href="${h}" data-r="${r}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg><span>${n}</span></a>`).join('')}</nav>
  <div class="topo-acoes"><button class="icone" data-cheia hidden>${desenho('M4.500 9V4.500H9M15 4.500h4.500V9M19.500 15v4.500H15M9 19.500H4.500V15')}</button><button id="som" class="icone"></button><button id="ajustes" class="icone" aria-label="Ajustes" title="Ajustes"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.600"/><circle cx="8" cy="17" r="2.600"/></svg></button></div></header><main></main><button class="icone sair-cheia" data-cheia hidden>${desenho('M9 4.500V9H4.500M19.500 9H15V4.500M15 19.500V15h4.500M4.500 15H9v4.500')}</button>`;
app.querySelectorAll('[data-cheia]').forEach(b => { b.onclick = alternar; });
// No site, aberto num celular Android: oferece o app instalável.
if (/Android/i.test(navigator.userAgent) && location.hostname.endsWith('github.io')) {
  const aviso = document.createElement('a'); aviso.className = 'baixar-app'; aviso.textContent = 'Baixar o app para Android';
  aviso.href = 'https://github.com/Caiocesarysl/laboratorio-de-aberturas/releases/download/android/laboratorio-de-aberturas.apk';
  app.prepend(aviso);
}
aplicarTema();
const main = app.querySelector('main');
let sair;
const secaoDe = (r, p) => ['meu-jogo', 'exercicios'].includes(r) || r === 'revisao' && p[0] === 'meu' ? 'meu-jogo'
  : r === 'jogar' || r === 'revisao' && p[0] === 'jogo' ? 'jogar' : r === 'explorar' ? 'explorar'
    : ['partidas', 'partida', 'adivinhe', 'revisao'].includes(r) ? 'partidas' : 'aula';
function abrir(topo = true) {
  sair?.(); main.innerHTML = '';
  let partes; try { partes = decodeURIComponent(location.hash).split('/'); } catch { partes = []; }
  const [, r = '', ...p] = partes, secao = secaoDe(r, p);
  app.querySelectorAll('[data-r]').forEach(a => { if (a.dataset.r === secao) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  sair = r === 'aula' ? telaAula(main, ...p) : r === 'treino' ? telaTreino(main, ...p) : r === 'explorar' ? telaExplorar(main, p[0], p[1])
    : r === 'partidas' ? listaPartidas(main, p[0]) : r === 'partida' ? telaPartida(main, ...p) : r === 'adivinhe' ? telaAdivinhe(main, p[0], p[1], p[2]) : r === 'meu-jogo' ? telaMeuJogo(main) : r === 'exercicios' ? telaExercicios(main) : r === 'jogar' ? telaJogar(main, p[0], p[1]) : r === 'revisao' ? telaRevisao(main, p[0], p[1], p[2])
      : r === 'repertorio' ? telaRepertorio(main) : r === 'taticas' ? telaTaticas(main, p[0]) : r === 'finais' ? telaFinais(main, p[0]) : catalogo(main);
  conferir(); if (topo) scrollTo(0, 0);
}
const botaoSom = app.querySelector('#som');
const pintarSom = () => {
  const on = prefs.som !== false; botaoSom.setAttribute('aria-pressed', on);
  botaoSom.setAttribute('aria-label', 'Som das jogadas'); botaoSom.title = on ? 'Som ligado' : 'Som desligado';
  botaoSom.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="${on ? 'M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11' : 'M16 9.500l5 5M21 9.500l-5 5'}"/></svg>`;
};
botaoSom.onclick = () => { salvarPref('som', prefs.som === false); pintarSom(); if (prefs.som) tocar('lance'); };
pintarSom();
app.querySelector('#ajustes').onclick = () => abrirAjustes({ aoMudar: redesenhar => { pintarSom(); if (redesenhar) abrir(false); } });
addEventListener('hashchange', () => abrir());
abrir();
// Partidas novas do Meu Jogo: ao abrir o app e ao voltar para ele.
setTimeout(procurarNovas, 300);
document.addEventListener('visibilitychange', () => { if (!document.hidden) procurarNovas(); });
// Progresso que chegou de outro aparelho: atualiza as telas que o mostram, sem interromper uma busca ou um treino.
iniciar();
addEventListener('progresso-novo', () => { if (/^#?\/?(repertorio)?$/.test(location.hash) && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) && !main.querySelector('form :is(input,textarea):not(:placeholder-shown):not([type=checkbox]):not([type=file])')) abrir(false); });

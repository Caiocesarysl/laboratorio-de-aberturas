import { catalogo } from './telas/catalogo.js';
import { telaAula } from './telas/aula.js';
import { telaTreino } from './telas/treino.js';
import { telaExplorar } from './telas/explorar.js';
import { listaPartidas, telaPartida, telaAdivinhe } from './telas/partidas.js';
import { telaMeuJogo } from './telas/meujogo.js';
import { telaExercicios } from './telas/exercicios.js';
import { telaJogar } from './telas/jogar.js';
import { telaRevisao } from './telas/revisao.js';
import { prefs, salvarPref } from './progresso.js';
import { tocar } from './som.js';

const app = document.getElementById('app');
app.innerHTML = `<header class="topo"><a class="marca" href="#/"><i class="p-wN"></i>Laboratório de Aberturas</a>
  <nav><a href="#/" data-r="aula">Aulas</a><a href="#/explorar" data-r="explorar">Laboratório</a><a href="#/partidas" data-r="partidas">Estudo de Partidas</a><a href="#/meu-jogo" data-r="meu-jogo">Meu Jogo</a></nav>
  <button id="som" class="som" aria-pressed="true" title="Ligar ou desligar o som das jogadas"></button><label>Notação <select id="notacao"><option value="pt">Cf3 (português)</option><option value="en">Nf3 (inglês)</option><option value="fig">♞f3 (figuras)</option></select></label></header><main></main>`;
// No site, aberto num celular Android: oferece o app instalável.
if (/Android/i.test(navigator.userAgent) && location.hostname.endsWith('github.io')) {
  const aviso = document.createElement('a'); aviso.className = 'baixar-app'; aviso.textContent = 'Baixar o app para Android';
  aviso.href = 'https://github.com/Caiocesarysl/laboratorio-de-aberturas/releases/download/android/laboratorio-de-aberturas.apk';
  app.prepend(aviso);
}
const main = app.querySelector('main'), sel = app.querySelector('#notacao');
let sair;
function abrir(topo = true) {
  sair?.(); main.innerHTML = '';
  const [, r = '', ...p] = decodeURIComponent(location.hash).split('/');
  const secao = ['meu-jogo', 'exercicios'].includes(r) || r === 'revisao' && p[0] === 'meu' ? 'meu-jogo' : r === 'revisao' ? 'partidas' : ['explorar', 'jogar'].includes(r) ? 'explorar' : ['partidas', 'partida', 'adivinhe'].includes(r) ? 'partidas' : 'aula';
  app.querySelectorAll('[data-r]').forEach(a => a.toggleAttribute('aria-current', a.dataset.r === secao));
  sair = r === 'aula' ? telaAula(main, ...p) : r === 'treino' ? telaTreino(main, ...p) : r === 'explorar' ? telaExplorar(main, p[0])
    : r === 'partidas' ? listaPartidas(main, p[0]) : r === 'partida' ? telaPartida(main, ...p) : r === 'adivinhe' ? telaAdivinhe(main, p[0], p[1], p[2]) : r === 'meu-jogo' ? telaMeuJogo(main) : r === 'exercicios' ? telaExercicios(main) : r === 'jogar' ? telaJogar(main, p[0], p[1]) : r === 'revisao' ? telaRevisao(main, p[0], p[1], p[2]) : catalogo(main);
  if (topo) scrollTo(0, 0);
}
const botaoSom = app.querySelector('#som');
const pintarSom = () => { const on = prefs.som !== false; botaoSom.setAttribute('aria-pressed', on); botaoSom.textContent = on ? 'Som ligado' : 'Som desligado'; };
botaoSom.onclick = () => { salvarPref('som', prefs.som === false); pintarSom(); if (prefs.som) tocar('lance'); };
pintarSom();
sel.value = prefs.notacao;
sel.onchange = () => { salvarPref('notacao', sel.value); abrir(false); };
addEventListener('hashchange', () => abrir());
abrir();

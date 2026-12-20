import { catalogo } from './telas/catalogo.js';
import { telaAula } from './telas/aula.js';
import { telaTreino } from './telas/treino.js';
import { telaExplorar } from './telas/explorar.js';
import { prefs, salvarPref } from './progresso.js';

const app = document.getElementById('app');
app.innerHTML = `<header class="topo"><a class="marca" href="#/"><i class="p-wN"></i>Laboratório de Aberturas</a>
  <nav><a href="#/" data-r="aula">Aulas</a><a href="#/explorar" data-r="explorar">Laboratório</a></nav>
  <label>Notação <select id="notacao"><option value="pt">Cf3 (português)</option><option value="en">Nf3 (inglês)</option><option value="fig">♞f3 (figuras)</option></select></label></header><main></main>`;
const main = app.querySelector('main'), sel = app.querySelector('#notacao');
let sair;
function abrir(topo = true) {
  sair?.(); main.innerHTML = '';
  const [, r = '', ...p] = decodeURIComponent(location.hash).split('/');
  app.querySelectorAll('[data-r]').forEach(a => a.toggleAttribute('aria-current', (a.dataset.r === 'explorar') === (r === 'explorar')));
  sair = r === 'aula' ? telaAula(main, ...p) : r === 'treino' ? telaTreino(main, ...p) : r === 'explorar' ? telaExplorar(main, p[0]) : catalogo(main);
  if (topo) scrollTo(0, 0);
}
sel.value = prefs.notacao;
sel.onchange = () => { salvarPref('notacao', sel.value); abrir(false); };
addEventListener('hashchange', () => abrir());
abrir();

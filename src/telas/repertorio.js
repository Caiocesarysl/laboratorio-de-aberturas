// Tela Meu repertório: as linhas escolhidas de cada cor, o que falta cobrir e a escolha das linhas.
import { aulas } from '../livro.js';
import { rota } from './catalogo.js';
import { lance, texto, esc, limpo } from '../notacao.js';
import { idLinha, noRepertorio, mudarRepertorio, situacao, vencida, dominada, registro, prefs, salvarPref } from '../progresso.js';
import { caixa, termos, combina } from '../busca.js';
import { repertorio, paraTreinar, cobertura, PRONTOS, linhasDe } from '../repertorio.js';

const id = l => idLinha(l.aula, l), LADO = { w: 'Brancas', b: 'Negras' };
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
export const treinar = l => `${rota('treino', l)}/repertorio`;

export function telaRepertorio(el) {
  el.innerHTML = `<div class="catalogo repertorio"><div class="rep-topo"></div>
    <section class="bloco escolher"><h2>Escolher linhas</h2><p class="fraco">Abra uma aula e marque as linhas que você quer jogar. Uma abertura de Brancas e uma resposta para cada primeiro lance já dão um repertório completo.</p>
      <form class="filtros" role="search">${caixa({ dica: 'Buscar abertura ou variante', rotulo: 'Buscar linha para o repertório' })}</form><p class="vazio" hidden>Nenhuma aula tem esse nome.</p>
      ${['w', 'b'].map(c => `<h3>Aulas de ${LADO[c]}</h3><div class="aulas-rep">${aulas.filter(a => a.lado === c).map(a => `<details data-aula="${a.id}"><summary>${a.nome} <small></small></summary>
        <button class="link" data-todas></button>${a.linhas.map((l, i) => `<label class="linha chave"><input type="checkbox" data-l="${i}"> <span>${texto(l.nome)}${l.lado !== a.lado ? ` <small>de ${LADO[l.lado]}</small>` : ''}</span></label>`).join('')}</details>`).join('')}</div>`).join('')}</section></div>`;
  const topo = el.querySelector('.rep-topo');

  const f = el.querySelector('form'); f.onsubmit = e => e.preventDefault();
  f.oninput = () => {
    const ts = termos(f.busca.value); let n = 0;
    el.querySelectorAll('[data-aula]').forEach(d => { d.hidden = !combina(limpo(d.textContent), ts); d.open = ts.length > 0 && !d.hidden && !combina(limpo(d.querySelector('summary').textContent), ts); n += !d.hidden; });
    el.querySelectorAll('.aulas-rep').forEach(g => { g.hidden = g.previousElementSibling.hidden = !g.querySelector('[data-aula]:not([hidden])'); });
    el.querySelector('.vazio').hidden = n > 0;
  };
  function linhaDe(l) {
    const k = id(l), s = situacao(k), estado = vencida(k) ? 'rever' : dominada(k) ? 'dominada' : registro(k)?.etapa ? 'treinada' : '';
    return `<li><span class="fileira"><i class="${estado}"></i></span><a href="${rota('aula', l)}">${texto(l.nome)}</a><small>${s || 'ainda não treinada'}</small><button class="link" data-tirar="${esc(k)}" aria-label="Tirar do repertório: ${esc(l.nome.replace(/[[\]]/g, ''))}">Tirar</button></li>`;
  }
  // As respostas que você já tem acendem; as que faltam levam à aula que ensina uma.
  function respostas(c) {
    const quadros = cobertura(c); if (!quadros.length) return '';
    return quadros.map(({ antes, respostas: rs }) => {
      const falta = rs.filter(r => !r.tem), num = antes ? '1... ' : '1. ';
      return `<div class="cobre"><p>${antes ? `Depois de 1. ${lance(antes)}, você tem linha contra` : 'Você tem linha contra'}</p>
        <div class="casas-rep">${rs.map(r => `<span class="${r.tem ? 'tem' : ''}" title="${r.tem ? plural(r.tem, 'linha sua', 'linhas suas') : 'Falta escolher'}">${num}${lance(r.san)}<span class="so-leitor">${r.tem ? ', coberto' : ', falta'}</span></span>`).join('')}</div>
        ${falta.length ? `<p class="fraco">Falta escolher contra ${falta.map(r => `<b>${num}${lance(r.san)}</b> (${r.aulas.slice(0, 3).map(a => `<a href="#/aula/${a.id}">${esc(a.nome)}</a>`).join(', ')}${r.aulas.length > 3 ? ' e outras' : ''})`).join('; ')}.</p>` : '<p class="fraco">Todos os lances que as aulas cobrem têm resposta.</p>'}</div>`;
    }).join('');
  }
  function cor(c) {
    const ls = repertorio(c), por = new Map(); for (const l of ls) por.set(l.aula, [...(por.get(l.aula) || []), l]);
    return `<section class="lado-rep ${c}"><h2>De ${LADO[c]} <small>${ls.length ? plural(ls.length, 'linha', 'linhas') : 'nenhuma linha ainda'}</small></h2>${ls.length || c === 'b' && repertorio('w').length ? respostas(c) : ''}
      ${[...por].map(([a, v]) => `<h3><a href="#/aula/${a.id}">${a.nome}</a></h3><ul>${v.map(linhaDe).join('')}</ul>`).join('')}</section>`;
  }

  function desenhar() {
    const r = repertorio(), fila = paraTreinar(), hoje = r.filter(l => vencida(id(l))).length, novas = r.filter(l => !registro(id(l))).length;
    topo.innerHTML = r.length
      ? `<header class="abre"><div><h1>Meu repertório</h1><p>${plural(r.length, 'linha escolhida', 'linhas escolhidas')}, ${hoje} para revisar hoje e ${novas} ${novas === 1 ? 'ainda não treinada' : 'ainda não treinadas'}.</p></div>
          <div class="retomar">${fila.length ? `<a class="bt forte" href="${treinar(fila[0])}">Treinar o repertório</a>` : '<span class="fraco">Repertório em dia. As linhas voltam nos dias marcados.</span>'}</div></header>
        <label class="chave foco"><input type="checkbox" data-foco ${prefs.foco !== false ? 'checked' : ''}> Nas revisões de hoje, mostrar só as linhas do meu repertório</label>
        <div class="lados-rep">${cor('w')}${cor('b')}</div>`
      : `<header class="abre"><div><h1>Monte o seu repertório</h1><p>Escolha as linhas que você quer jogar de Brancas e de Negras. As revisões passam a mostrar só elas, e o app avisa contra quais lances ainda falta uma resposta.</p></div></header>
        <section class="bloco"><h2>Comece por um conjunto pronto</h2><p class="fraco">Cada um tem uma abertura de Brancas e respostas para 1. e4 e 1. d4. Depois é só tirar ou acrescentar linhas.</p>
        <div class="prontos">${PRONTOS.map((p, i) => `<div><h3>${p.nome}</h3><p>${p.texto}</p><p class="fraco">${p.aulas.map(x => aulas.find(a => a.id === x).nome).join(', ')}</p><button class="bt" data-pronto="${i}">Usar este conjunto</button></div>`).join('')}</div></section>`;
    for (const d of el.querySelectorAll('[data-aula]')) {
      const a = aulas.find(x => x.id === d.dataset.aula), n = a.linhas.filter(l => noRepertorio(id(l))).length;
      d.querySelector('summary small').textContent = n ? `${n} de ${a.linhas.length} no repertório` : plural(a.linhas.length, 'linha', 'linhas');
      d.classList.toggle('tem', !!n); d.querySelector('[data-todas]').textContent = n === a.linhas.length ? 'Desmarcar todas' : 'Marcar todas';
      d.querySelectorAll('[data-l]').forEach(x => { x.checked = noRepertorio(id(a.linhas[+x.dataset.l])); });
    }
  }
  el.onchange = e => {
    if (e.target.closest('form')) return;
    if (e.target.matches('[data-foco]')) return salvarPref('foco', e.target.checked);
    const d = e.target.closest('[data-aula]'); if (!d) return;
    mudarRepertorio(id(aulas.find(x => x.id === d.dataset.aula).linhas[+e.target.dataset.l]), e.target.checked); desenhar();
  };
  el.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tirar) mudarRepertorio(b.dataset.tirar, false);
    else if (b.dataset.pronto) { mudarRepertorio(linhasDe(PRONTOS[+b.dataset.pronto].aulas).map(id), true); desenhar(); return scrollTo(0, 0); }
    else if ('todas' in b.dataset) { const a = aulas.find(x => x.id === b.closest('[data-aula]').dataset.aula); mudarRepertorio(a.linhas.map(id), !a.linhas.every(l => noRepertorio(id(l)))); }
    else return;
    desenhar();
  };
  desenhar();
  return () => { el.onchange = el.onclick = null; };
}

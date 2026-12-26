// Quadro do início com as partidas jogadas desde a última vez.
import { rota } from './catalogo.js';
import { miniatura } from '../tabuleiro.js';
import { lance, texto, numero, esc } from '../notacao.js';
import { carregar, guardar, idRota } from '../meujogo.js';
import { comparador } from '../ultimas.js';

const VISIVEIS = 3, RES = { v: 'Vitória', e: 'Empate', d: 'Derrota' };
const nLances = k => { const n = Math.ceil(k / 2); return `${n} ${n === 1 ? 'lance' : 'lances'}`; };

function partida(g, s) {
  const quem = `<h3><span class="res ${g.res}">${RES[g.res]}</span> ${g.cor === 'w' ? 'de Brancas' : 'de Negras'} contra ${esc(g.adv)}</h3>`, revisar = `<a class="bt" href="#/revisao/meu/${idRota(g.id)}">Revisar a partida</a>`;
  if (!s) return `<article class="ultima sem-figura"><div>${quem}<p>Você ainda não tem linhas de ${g.cor === 'w' ? 'Brancas' : 'Negras'} no repertório para comparar.</p><div class="acoes"><a class="bt forte" href="#/repertorio">Escolher linhas</a>${revisar}</div></div></article>`;
  const lab = `#/explorar/${s.ucis.join('-')}/${g.cor}`, jogou = s.san && `<b>${numero(s.k)} ${lance(s.san)}</b>`; let diz, acoes;
  if (s.tipo === 'meu') {
    const e = s.esperado[0], outros = s.esperado.slice(1, 3).map(x => `<b>${lance(x.san)}</b>`);
    diz = `Você saiu do repertório com ${jogou}. O lance preparado era <b>${lance(e.san)}</b>${outros.length ? ` (ou ${outros.join(' ou ')})` : ''}, da linha ${texto(e.l.nome)}.`;
    acoes = `<a class="bt forte" href="${rota('treino', e.l)}/repertorio">Treinar esta linha</a><a class="bt" href="${lab}">Ver no laboratório</a>`;
  } else if (s.tipo === 'adv') {
    diz = `O adversário saiu do seu repertório com ${jogou}. Você ainda não tem resposta para esse lance.`;
    acoes = `<a class="bt forte" href="${lab}">Preparar uma resposta</a>`;
  } else {
    diz = `Você seguiu o repertório até o fim da linha: ${nLances(s.k)}${s.linha ? `, em ${texto(s.linha.nome)}` : ''}.`;
    acoes = `<a class="bt" href="${lab}">Continuar a linha no laboratório</a>`;
  }
  return `<article class="ultima">${miniatura(s.depois, g.cor)}<div>${quem}<p>${diz}</p><div class="acoes">${acoes}${revisar}</div></div></article>`;
}

export function quadroUltimas(el) {
  const d = carregar(), ids = new Set(d?.novas || []), v = ids.size ? d.partidas.filter(g => ids.has(g.id)) : [];
  if (!v.length) { el.innerHTML = ''; return; }
  const comparar = comparador(), r = v.map(g => [g, comparar(g)]), meus = r.filter(([, s]) => s?.tipo === 'meu').length, adv = r.filter(([, s]) => s?.tipo === 'adv').length;
  const conta = [meus && `em ${meus} você saiu primeiro do repertório`, adv && `em ${adv} foi o adversário`].filter(Boolean).join(' e ');
  const cartoes = r.slice(0, 20).map(([g, s]) => partida(g, s)), sobra = v.length - cartoes.length;
  el.innerHTML = `<section class="bloco ultimas" aria-label="Partidas novas"><header><div><h2>${v.length === 1 ? 'Uma partida nova' : `${v.length} partidas novas`}</h2>${conta ? `<p class="fraco">${conta[0].toUpperCase()}${conta.slice(1)}.</p>` : ''}</div><button class="bt" data-vistas>Já vi</button></header>
    ${cartoes.slice(0, VISIVEIS).join('')}${cartoes.length > VISIVEIS ? `<details><summary>Ver mais ${cartoes.length - VISIVEIS}</summary>${cartoes.slice(VISIVEIS).join('')}</details>` : ''}
    ${sobra ? `<p class="fraco">Outras ${sobra} estão em <a href="#/meu-jogo">Meu Jogo</a>.</p>` : ''}</section>`;
  el.querySelector('[data-vistas]').onclick = () => { const x = carregar(); if (x) { x.novas = []; guardar(x); } el.innerHTML = ''; };
}

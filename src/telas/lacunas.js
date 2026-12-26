// Lances dos adversários que o repertório ainda não responde, somados em todas as partidas importadas.
import { rota } from './catalogo.js';
import { miniatura } from '../tabuleiro.js';
import { lance, texto, numero, esc } from '../notacao.js';
import { lacunas } from '../ultimas.js';
import { idLinha, mudarRepertorio } from '../progresso.js';

const LADO = { w: 'Brancas', b: 'Negras' }, n1 = x => String(Math.round(x * 10) / 10).replace('.', ',');
const partidas = n => `${n} ${n === 1 ? 'partida' : 'partidas'}`, pontos = n => `${n1(n)} ${n > 0 && n < 2 ? 'ponto' : 'pontos'}`;
const sequencia = (sans, k) => sans.slice(0, k).map((s, i) => `${i % 2 ? '' : `${numero(i)} `}${lance(s)}`).join(' ');

function cartao(x, media, jogos) {
  const p = x.placar, lab = `#/explorar/${x.ucis.join('-')}/${x.cor}`, as = x.aulas, a = as.length === 1 && as[0], mais = x.resposta;
  return `<article class="desvio">${miniatura(x.depois, x.cor)}<div>
    <h3>${numero(x.k)} ${lance(x.san)} <small>em ${partidas(x.jogos.length)}, você de ${LADO[x.cor]}</small></h3>
    <p>${x.k ? `Depois de <b>${sequencia(x.jogos[0].sans.split(' ', x.k), x.k)}</b>` : 'Na posição inicial'}, o adversário jogou <b>${lance(x.san)}</b>.${mais ? ` Sua resposta mais comum foi <b>${lance(mais.san)}</b>, em ${mais.n} de ${x.jogos.length}.` : ''}</p>
    <p class="fraco">${x.perdidos ? `Você perdeu <b>${pontos(x.perdidos)}</b> de ${x.jogos.length}` : 'Você não perdeu pontos'} (${p.v}V ${p.e}E ${p.d}D)${p.n >= 3 ? `. Fez ${p.pct}%; sua média de ${LADO[x.cor]} é ${media}%` : ''}.</p>
    ${a ? `<p>A aula ${esc(a.l.aula.nome)} responde com <b>${lance(a.l.lances[a.i].san)}</b>, na linha ${texto(a.l.nome)}.</p>` : as.length ? `<p>Aulas que ensinam uma resposta: ${as.slice(0, 4).map(y => `<a href="${rota('aula', y.l)}/${y.i}">${esc(y.l.aula.nome)}</a>`).join(', ')}${as.length > 4 ? ' e outras' : ''}.</p>` : ''}
    <div class="acoes">${a ? `<button class="bt" data-por="${esc(idLinha(a.l.aula, a.l))}">Pôr essa linha no repertório</button><a class="bt" href="${rota('aula', a.l)}/${a.i}">Ver na aula</a>` : ''}<a class="bt" href="${lab}">Preparar uma resposta</a><a class="bt" href="#/jogar/${x.ucis.join('-')}/${x.cor}">Jogar a partir daqui</a></div>${jogos ? jogos(x.jogos) : ''}</div></article>`;
}

// `max`: quantas mostrar abertas. `resto`: endereço da lista completa; sem ele, as demais ficam em "Ver mais".
export function quadroLacunas(lista, { max = 6, resto = '', jogos } = {}) {
  const r = lacunas(lista), v = r.lista, total = v.reduce((n, x) => n + x.jogos.length, 0), perdidos = v.reduce((n, x) => n + x.perdidos, 0);
  const cartoes = x => x.map(y => cartao(y, r.media[y.cor], jogos)).join(''), sobra = v.length - max, topo = v.slice(0, 3).reduce((n, x) => n + x.perdidos, 0);
  return `<section class="bloco lacunas"><h2>Lances sem resposta no seu repertório</h2>
    ${r.sem.map(s => `<p class="nota">Você ainda não tem linhas de ${LADO[s.cor]} no repertório: ${partidas(s.n)} de ${LADO[s.cor]} ${s.n === 1 ? 'ficou' : 'ficaram'} fora desta conta. <a href="#/repertorio">Escolher linhas</a></p>`).join('')}
    ${v.length ? `<p class="fraco">Em ${total} de ${partidas(r.comparadas)}, o adversário foi o primeiro a sair do seu repertório. Nelas você perdeu ${pontos(perdidos)}${v.length > 3 && topo ? `, e ${pontos(topo)} ${topo < 2 ? 'veio' : 'vieram'} dos três primeiros lances da lista` : ''}. Derrota conta 1 e empate conta meio. O resultado depende da partida inteira, então use a lista para decidir o que preparar primeiro.</p>
      ${cartoes(v.slice(0, max))}${sobra > 0 ? resto ? `<p><a href="${resto}">Ver a lista completa em Meu Jogo</a></p>` : `<details class="mais-lacunas"><summary>Ver mais ${Math.min(sobra, 30)}</summary>${cartoes(v.slice(max, max + 30))}</details>` : ''}`
      : r.comparadas ? '<p class="nota">Nessas partidas, nenhum adversário saiu do seu repertório antes de você.</p>' : ''}</section>`;
}
// Botão "Pôr essa linha no repertório". Devolve verdadeiro se o clique foi nele.
export function porLinha(e) {
  const b = e.target.closest('[data-por]'); if (!b) return false;
  mudarRepertorio(b.dataset.por, true); return true;
}

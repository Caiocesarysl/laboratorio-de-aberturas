import { Chess } from 'chess.js';
import { nomes, consultar, nomeAtual, aulasNaPosicao, partidasNaPosicao } from '../livro.js';
import { Mesa, planilha, centrar } from './mesa.js';
import { rota } from './catalogo.js';
import { lance, texto, esc, limpo } from '../notacao.js';

let indice, busca = '';
const deUci = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });

export function telaExplorar(el, ucis) {
  indice ||= nomes.map(n => limpo(`${n[0]} ${n[1]} ${n[2]}`));
  const inicial = new Chess().fen();
  let h = [{ fen: inicial }], i = 0;
  const jogar = m => {
    const j = new Chess(h[i].fen); let r; try { r = j.move(m); } catch { return false; }
    if (h[i + 1]?.uci !== r.lan) { h = h.slice(0, i + 1); h.push({ fen: j.fen(), san: r.san, uci: r.lan, de: r.from, para: r.to }); }
    i++; return true;
  };
  const carregar = (sans, fen = inicial) => { h = [{ fen }]; i = 0; sans.every(jogar); desenhar(); };
  const ir = k => { i = { ini: 0, ant: Math.max(0, i - 1), prox: Math.min(h.length - 1, i + 1), fim: h.length - 1 }[k] ?? k; desenhar(); };
  const mesa = new Mesa(el, { orient: 'w', navegar: ir, aoJogar: m => { jogar(m); desenhar(); } });

  mesa.roteiro.innerHTML = `<h2>Encontrar abertura</h2><input type="search" placeholder="Nome ou código, como B90" aria-label="Encontrar abertura" value="${esc(busca)}"><div class="achados"></div>
    <details><summary>Colar partida ou posição</summary><textarea rows="4" aria-label="PGN ou FEN" placeholder="Cole um PGN ou FEN"></textarea><button class="bt" data-colar>Abrir no tabuleiro</button><p class="recado" role="status"></p></details>`;
  const campo = mesa.roteiro.querySelector('input'), achados = mesa.roteiro.querySelector('.achados');
  function procurar() {
    busca = campo.value; const t = limpo(busca).split(/\s+/).filter(Boolean);
    if (!t.length) { achados.innerHTML = `<p class="fraco">${nomes.length.toLocaleString('pt-BR')} nomes na base. Busque em português ou inglês.</p>`; return; }
    const r = nomes.map((_, k) => k).filter(k => t.every(x => indice[k].includes(x))).sort((a, b) => nomes[a][3].length - nomes[b][3].length);
    achados.innerHTML = r.slice(0, 60).map(k => `<button data-n="${k}"><b>${esc(nomes[k][1])}</b><small>${nomes[k][0]}</small></button>`).join('')
      + (r.length > 60 ? `<p class="fraco">Mais ${r.length - 60} resultados. Digite mais uma palavra.</p>` : '') || '<p class="fraco">Nada encontrado. Tente o nome em inglês ou o código.</p>';
  }
  campo.oninput = procurar; procurar();
  achados.onclick = e => { const b = e.target.closest('[data-n]'); if (b) carregar(nomes[b.dataset.n][3].split(' ')); };
  mesa.roteiro.querySelector('[data-colar]').onclick = () => {
    const t = mesa.roteiro.querySelector('textarea').value.trim(), aviso = mesa.roteiro.querySelector('.recado'); aviso.textContent = '';
    try {
      if (/^([1-8pnbrqkPNBRQK]+\/){7}/.test(t)) return carregar([], new Chess(t).fen());
      const j = new Chess(); j.loadPgn(t); const s = j.history(); if (!s.length) throw new Error('vazio');
      carregar(s, j.getHeaders().FEN || inicial);
    } catch { aviso.textContent = 'Não foi possível ler esse texto. Confira se é um PGN com lances em inglês (Nf3) ou um FEN completo.'; }
  };

  function desenhar() {
    const p = h[i], r = consultar(p.fen), nm = nomeAtual(h.slice(0, i + 1).map(x => x.fen)), as = aulasNaPosicao(p.fen), ps = partidasNaPosicao(p.fen);
    mesa.mostrar(p.fen, { de: p.de, para: p.para });
    const cont = r?.lances.map(x => {
      const j = new Chess(p.fen); j.move(x.san); const n = consultar(j.fen())?.nome;
      return `<button data-san="${x.san}"><b>${lance(x.san)}</b><span>${n && n !== nm ? esc(n[1]) : 'Segue na mesma variante'}</span><small>${x.n}</small><i style="width:${x.n / r.lances[0].n * 100}%"></i></button>`;
    }).join('');
    mesa.painel.innerHTML = `<div class="nome" aria-live="polite"><p class="lance">${nm ? esc(nm[1]) : i ? 'Posição sem nome' : 'Posição inicial'}</p>${nm ? `<p class="fraco">${nm[0]}. Em inglês: ${esc(nm[2])}</p>` : ''}</div>
      ${as.length ? `<div class="desvios"><h3>Há aula sobre esta posição</h3>${as.slice(0, 4).map(x => `<a href="${rota('aula', x.l)}/${x.i}">${texto(x.a.nome)}</a>`).join('')}</div>` : ''}
      ${ps.length ? `<div class="desvios"><h3>Partidas famosas passaram por aqui</h3>${ps.slice(0, 4).map(x => `<a href="#/partida/${x.p.id}/${x.i}">${esc(x.p.titulo)} <small>${esc(x.p.brancas)} – ${esc(x.p.negras)}, ${x.p.ano}</small></a>`).join('')}</div>` : ''}
      <div><h3 class="sub">${cont ? 'Continuações conhecidas' : 'Fora do livro'}</h3>${cont ? `<p class="fraco">O número indica quantas variantes com nome passam pelo lance.</p><div class="continua">${cont}</div>`
        : '<p class="nota">Nenhuma variante com nome segue daqui. Continue jogando à vontade e ligue a Análise para ver o que o motor sugere.</p>'}</div>
      ${h.length > 1 ? planilha(h.slice(1).map(x => x.san), i) : ''}
      <div class="acoes">${h[0].fen === inicial ? `<a class="bt" href="#/jogar/${h.slice(1, i + 1).map(x => x.uci).join('-') || 'inicio'}">Jogar daqui contra o computador</a>` : ''}${h.length > 1 ? '<button class="bt" data-zerar>Recomeçar</button>' : ''}</div>`;
    centrar(mesa.painel);
    if (h[0].fen === inicial) history.replaceState(null, '', `#/explorar${i ? `/${h.slice(1, i + 1).map(x => x.uci).join('-')}` : ''}`);
  }
  mesa.painel.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.san) { jogar(b.dataset.san); desenhar(); } else if (b.dataset.i) ir(+b.dataset.i); else if ('zerar' in b.dataset) carregar([]);
  };
  mesa.analise.onclick = e => { const b = e.target.closest('[data-uci]'); if (b) { jogar(deUci(b.dataset.uci)); desenhar(); } };
  if (ucis) ucis.split('-').every(u => jogar(deUci(u)));
  desenhar();
  return () => mesa.fechar();
}

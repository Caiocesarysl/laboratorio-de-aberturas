import { Chess } from 'chess.js';
import { nomes, consultar, nomeAtual, aulasNaPosicao, partidasNaPosicao } from '../livro.js';
import { Mesa, planilha, centrar } from './mesa.js';
import { rota } from './catalogo.js';
import { lance, texto, esc, limpo, lerPgn, caminhoFen, lerCaminhoFen } from '../notacao.js';
import { anotacoes } from '../progresso.js';
import { blocoNota, ligarNotas } from './anotacoes.js';
import { copiar } from './ajustes.js';
import { minhaLinha } from '../minhas.js';
import { salvarLinha } from './salvarlinha.js';
import { caixa, termos, combina, realcar } from '../busca.js';

let indice, busca = '';
// Os últimos lances de cada resultado: são eles que distinguem duas variantes de nome parecido.
const comLances = s => { const v = s.split(' '), i0 = Math.max(0, v.length - 4) & ~1; return (i0 ? '… ' : '') + v.slice(i0).map((x, k) => `${(i0 + k) % 2 ? '' : `${(i0 + k) / 2 + 1}. `}${lance(x)}`).join(' '); };
const deUci = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });

// lado: cor de quem está estudando ('w' ou 'b'), para virar o tabuleiro. Numa linha sua, o segundo pedaço do endereço é o lance.
export function telaExplorar(el, ucis, lado) {
  const propria = ucis?.startsWith('minha:') ? minhaLinha(ucis.slice(6)) : null;
  indice ||= nomes.map(n => limpo(`${n[0]} ${n[1]} ${n[2]}`));
  const inicial = new Chess().fen();
  let h = [{ fen: inicial }], i = 0;
  let original = null; // a linha que estava aberta antes de você experimentar outro lance no meio dela
  const jogar = m => {
    const j = new Chess(h[i].fen); let r; try { r = j.move(m); } catch { return false; }
    if (h[i + 1]?.uci !== r.lan) {
      if (h.length > i + 1 && !original) original = { h, i };
      h = h.slice(0, i + 1); h.push({ fen: j.fen(), san: r.san, uci: r.lan, de: r.from, para: r.to }); }
    i++; return true;
  };
  const carregar = (sans, fen = inicial) => { h = [{ fen }]; i = 0; original = null; sans.every(jogar); desenhar(); };
  const ir = k => { i = { ini: 0, ant: Math.max(0, i - 1), prox: Math.min(h.length - 1, i + 1), fim: h.length - 1 }[k] ?? k; desenhar(); };
  // O endereço da posição aberta: os lances desde o início ou, se ela foi colada, a própria posição.
  const caminho = () => h[0].fen === inicial ? h.slice(1, i + 1).map(x => x.uci).join('-') : caminhoFen(h[i].fen);
  const minhas = anotacoes();
  const mesa = new Mesa(el, { orient: propria?.lado || (lado === 'b' ? 'b' : 'w'), navegar: ir, assistir: true, aoJogar: m => { jogar(m); desenhar(); } });

  mesa.roteiro.classList.add('procura');
  mesa.roteiro.innerHTML = `<h2>Encontrar abertura</h2>${caixa({ dica: 'Nome ou código', rotulo: 'Encontrar abertura', valor: busca })}<div class="achados"></div>
    <details><summary>Colar partida ou posição</summary><textarea rows="4" aria-label="PGN ou FEN" placeholder="Cole um PGN ou FEN"></textarea><button class="bt" data-colar>Abrir no tabuleiro</button><p class="recado" role="status"></p></details>
    ${minhas.length ? `<details class="minhas-notas"><summary>Minhas anotações (${minhas.length})</summary>${minhas.map(x => `<a href="#/explorar${x.c ? `/${esc(x.c)}` : ''}">${esc(x.t.length > 90 ? `${x.t.slice(0, 90)}…` : x.t)}</a>`).join('')}</details>` : ''}`;
  const campo = mesa.roteiro.querySelector('input'), achados = mesa.roteiro.querySelector('.achados');
  function procurar() {
    busca = campo.value; const t = termos(busca);
    if (!t.length) { achados.innerHTML = `<p class="fraco">${nomes.length.toLocaleString('pt-BR')} nomes na base. Busque em português, em inglês ou pelo código, como B90.</p>`; return; }
    const r = nomes.map((_, k) => k).filter(k => combina(indice[k], t)).sort((a, b) => nomes[a][3].length - nomes[b][3].length);
    achados.innerHTML = r.slice(0, 60).map(k => `<button data-n="${k}"><b>${realcar(nomes[k][1], t)}</b><small>${nomes[k][0]}</small><small class="lances">${comLances(nomes[k][3])}</small></button>`).join('')
      + (r.length > 60 ? `<p class="fraco">Mais ${r.length - 60} resultados. Digite mais uma palavra.</p>` : '') || '<p class="fraco">Nada encontrado. Tente o nome em inglês ou o código.</p>';
  }
  // Seta para baixo sai da busca para os resultados; dali, as setas andam pela lista. Enter abre o primeiro.
  mesa.roteiro.addEventListener('keydown', e => {
    const bs = [...achados.querySelectorAll('[data-n]')], i = bs.indexOf(e.target); if (e.target !== campo && i < 0) return;
    if (e.key === 'Enter' && e.target === campo) bs[0]?.click();
    const passo = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!passo) return;
    e.preventDefault(); (i + passo < 0 ? campo : bs[Math.min(bs.length - 1, i + passo)])?.focus();
  });
  campo.oninput = procurar; procurar();
  achados.onclick = e => { const b = e.target.closest('[data-n]'); if (b) carregar(nomes[b.dataset.n][3].split(' ')); };
  mesa.roteiro.querySelector('[data-colar]').onclick = () => {
    const t = mesa.roteiro.querySelector('textarea').value.trim(), aviso = mesa.roteiro.querySelector('.recado'); aviso.textContent = '';
    try {
      if (/^([1-8pnbrqkPNBRQK]+\/){7}/.test(t)) return carregar([], new Chess(t).fen());
      const j = lerPgn(t), s = j.history();
      carregar(s, j.getHeaders().FEN || inicial);
      if (/\(/.test(t.replace(/\{[^}]*\}|\[[^\]]*\]/g, ''))) aviso.innerHTML = 'Aqui abre só a linha principal. Para treinar também as variantes, <a href="#/repertorio">importe o PGN no seu repertório</a>.';
    } catch { aviso.textContent = 'Não foi possível ler esse texto. Confira se é um PGN completo, com lances em português (Cf3) ou inglês (Nf3), ou um FEN.'; }
  };

  // O que as partidas do acervo fizeram nesta posição: resultado e lances seguintes, do mais jogado para o menos.
  function acervo(ps) {
    if (!ps.length) return '';
    const placar = { '1-0': 0, '1/2-1/2': 0, '0-1': 0 }, seg = new Map();
    for (const { p, i: k } of ps) { placar[p.resultado]++; const s = p.lances[k]?.san; if (s) seg.set(s, (seg.get(s) || 0) + 1); }
    const n = ps.length, pc = v => Math.round(v / n * 100), [b, e, g] = Object.values(placar);
    const jogo = x => `<a href="#/partida/${x.p.id}/${x.i}">${esc(x.p.titulo)} <small>${esc(x.p.brancas)} – ${esc(x.p.negras)}, ${x.p.ano}</small></a>`;
    const ord = [...ps].sort((x, y) => y.p.comentada - x.p.comentada || y.p.ano - x.p.ano);
    return `<div class="desvios acervo"><h3>${n === 1 ? 'Uma partida do acervo passou' : `${n} partidas do acervo passaram`} por aqui</h3>
      ${n >= 3 ? `<div class="placar-barra" role="img" aria-label="Brancas venceram ${b}, empates ${e}, Negras venceram ${g}">${[[b, 'vb'], [e, 've'], [g, 'vn']].map(([v, c]) => v ? `<span class="${c}" style="flex:${v}">${pc(v) >= 14 ? `${pc(v)}%` : ''}</span>` : '').join('')}</div><p class="fraco">Brancas venceram ${b}, ${e} ${e === 1 ? 'empate' : 'empates'}, Negras venceram ${g}.</p>` : ''}
      ${seg.size && n >= 3 ? `<p class="seguintes">Os mestres seguiram com ${[...seg].sort((x, y) => y[1] - x[1]).slice(0, 5).map(([s, c]) => `<button data-san="${s}">${lance(s)} <small>${c}</small></button>`).join('')}</p>` : ''}
      ${ord.slice(0, 3).map(jogo).join('')}${n > 3 ? `<details><summary>Ver mais ${Math.min(n - 3, 40)}</summary>${ord.slice(3, 43).map(jogo).join('')}</details>` : ''}</div>`;
  }
  // PGN da linha aberta, com a posição inicial quando ela não é a de sempre.
  function pgn() {
    const j = new Chess(h[0].fen); j.setHeader('Event', 'Laboratório de Aberturas'); j.setHeader('Date', new Date().toLocaleDateString('sv').replaceAll('-', '.'));
    h.slice(1).forEach(x => j.move(x.san)); return j.pgn();
  }

  function desenhar() {
    const p = h[i], r = consultar(p.fen), nm = nomeAtual(h.slice(0, i + 1).map(x => x.fen)), as = aulasNaPosicao(p.fen), ps = partidasNaPosicao(p.fen);
    mesa.mostrar(p.fen, { de: p.de, para: p.para });
    const cont = r?.lances.map(x => {
      const j = new Chess(p.fen); j.move(x.san); const n = consultar(j.fen())?.nome;
      return `<button data-san="${x.san}"><b>${lance(x.san)}</b><span>${n && n !== nm ? esc(n[1]) : 'Segue na mesma variante'}</span><small>${x.n}</small><i style="width:${x.n / r.lances[0].n * 100}%"></i></button>`;
    }).join('');
    mesa.painel.innerHTML = `<div class="nome" aria-live="polite"><p class="lance">${nm ? esc(nm[1]) : i || h[0].fen !== inicial ? 'Posição sem nome' : 'Posição inicial'}</p>${nm ? `<p class="fraco">${nm[0]}. Em inglês: ${esc(nm[2])}</p>` : ''}</div>
      ${as.length ? `<div class="desvios"><h3>Há aula sobre esta posição</h3>${as.slice(0, 4).map(x => `<a href="${rota('aula', x.l)}/${x.i}">${texto(x.a.nome)}</a>`).join('')}</div>` : ''}
      <div><h3 class="sub">${cont ? 'Continuações conhecidas' : 'Fora do livro'}</h3>${cont ? `<p class="fraco">O número indica quantas variantes com nome passam pelo lance.</p><div class="continua">${cont}</div>`
        : '<p class="nota">Nenhuma variante com nome segue daqui. Continue jogando à vontade e ligue a Análise para ver o que o motor sugere.</p>'}</div>
      ${acervo(ps)}
      ${original ? '<p class="desviou">Você saiu da linha que estava aberta. <button class="link" data-original>Voltar a ela</button></p>' : ''}
      ${h.length > 1 ? planilha(h.slice(1).map(x => x.san), i) : ''}
      <div class="acoes">${h[0].fen === inicial && h.length > 1 ? '<button class="bt forte" data-salvar>Salvar no repertório</button>' : ''}${h[0].fen === inicial ? `<a class="bt" href="#/jogar/${h.slice(1, i + 1).map(x => x.uci).join('-') || 'inicio'}">Jogar daqui contra o computador</a>` : ''}${h.length > 1 ? '<button class="bt" data-copiar="pgn">Copiar PGN</button>' : ''}<button class="bt" data-copiar="fen">Copiar FEN</button>${h.length > 1 ? '<button class="bt" data-zerar>Recomeçar</button>' : ''}</div><p class="recado" role="status"></p>${blocoNota(p.fen)}`;
    centrar(mesa.painel);
    history.replaceState(null, '', `#/explorar${caminho() ? `/${caminho()}` : ''}`);
  }
  mesa.painel.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.san) { jogar(b.dataset.san); desenhar(); } else if (b.dataset.i) ir(+b.dataset.i); else if ('zerar' in b.dataset) carregar([]);
    else if ('original' in b.dataset) { ({ h, i } = original); original = null; desenhar(); }
    else if ('salvar' in b.dataset) salvarLinha({ h, i, lado: mesa.tab.orient, aoSalvar: t => { const r = mesa.painel.querySelector('.recado'); if (r) r.innerHTML = t; } });
    else if (b.dataset.copiar) copiar(b.dataset.copiar === 'pgn' ? pgn() : h[i].fen).then(ok => { const r = mesa.painel.querySelector('.recado'); if (r) r.textContent = ok ? `${b.dataset.copiar.toUpperCase()} copiado.` : 'Este navegador não deixou copiar.'; });
  };
  // Passar o mouse numa continuação mostra o lance como seta no tabuleiro.
  mesa.painel.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse' || mesa.vendo) return;
    const b = e.target.closest('[data-san]'), base = mesa.tab.setas.filter(s => s[2]?.startsWith('motor')); let seta = [];
    if (b) try { const m = new Chess(h[i].fen).move(b.dataset.san); seta = [[m.from, m.to]]; } catch { /* lance de outra posição */ }
    if (b || mesa.tab.setas.length > base.length) mesa.tab.apontar([...base, ...seta]);
  });
  mesa.analise.onclick = e => { const b = e.target.closest('[data-uci]'); if (b) { jogar(deUci(b.dataset.uci)); desenhar(); } };
  ligarNotas(mesa.painel, caminho);
  const fen = lerCaminhoFen(ucis);
  if (fen) { try { h = [{ fen: new Chess(fen).fen() }]; mesa.tab.virar(fen.split(' ')[1] === 'b' ? 'b' : 'w'); } catch { /* endereço inválido: abre na posição inicial */ } }
  else if (propria) { propria.sans.every(jogar); i = Math.min(h.length - 1, lado === undefined ? i : +lado || 0); }
  else if (ucis) ucis.split('-').every(u => jogar(deUci(u)));
  desenhar();
  return () => mesa.fechar();
}

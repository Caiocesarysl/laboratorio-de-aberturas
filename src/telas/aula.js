import { aulas, nota, desvios, taticas } from '../livro.js';
import { Mesa, planilha, centrar } from './mesa.js';
import { rota } from './catalogo.js';
import { lance, texto, numero, casas, rotas, esc } from '../notacao.js';
import { idLinha, situacao, salvarPref, noRepertorio, mudarRepertorio } from '../progresso.js';
import { blocoNota, ligarNotas } from './anotacoes.js';

const TIPO = { principal: 'Linha principal', variante: 'Variante', gambito: 'Gambito', armadilha: 'Armadilha', modelo: 'Partida modelo' };

export function roteiro(a, atual, tela = 'aula') {
  const marca = on => on ? 'aria-current="page"' : '';
  return `<a class="volta" href="#/">Todas as aulas</a><h2>${a.nome}</h2><nav aria-label="Roteiro da aula">
    <a href="#/aula/${a.id}" ${marca(atual === null)}><b>Entenda a ideia</b><small>Planos e cuidados</small></a>
    ${a.linhas.map((l, i) => {
      const s = situacao(idLinha(a, l)), estado = `${s ? `, ${s}` : ''}${noRepertorio(idLinha(a, l)) ? ', no repertório' : ''}`;
      return `<a href="${rota(tela, l)}" ${marca(atual === i)}><b>${texto(l.nome)}</b><small>${TIPO[l.tipo]}${estado}</small></a>`;
    }).join('')}</nav>`;
}

// Botão que põe ou tira linhas do repertório; aceso quando todas elas já estão nele.
const botaoRep = (ids, varias) => { const on = ids.every(noRepertorio); return `<button class="bt no-rep" data-rep aria-pressed="${on}">${on ? `No repertório` : varias ? 'Pôr a abertura no repertório' : 'Pôr no repertório'}</button>`; };

export function telaAula(el, id, idx, passo) {
  const a = aulas.find(x => x.id === id); if (!a) { location.hash = '#/'; return; }
  if (idx === undefined) return fundamentos(el, a);
  const linha = a.linhas[+idx]; if (!linha) { location.hash = `#/aula/${id}`; return; }
  const n = linha.lances.length; salvarPref('ultimo', { a: id, l: +idx });
  let i = Math.min(+passo || 0, n);
  const ir = k => { i = { ini: 0, ant: Math.max(0, i - 1), prox: Math.min(n, i + 1), fim: n }[k] ?? k; desenhar(); };
  // No tabuleiro da aula, jogar o lance certo avança; jogar o de outra linha leva até ela.
  const aoJogar = m => {
    const uci = m.from + m.to + (m.promotion || ''); if (linha.lances[i]?.uci === uci) return ir('prox');
    const d = desvios(linha, i).find(x => x.linha.lances[x.i - 1].uci === uci);
    if (d) { location.hash = `${rota('aula', d.linha)}/${d.i}`; return; }
    mesa.painel.querySelector('.recado').innerHTML = `Esse lance não está nesta aula. <a href="#/explorar/${[...linha.lances.slice(0, i).map(l => l.uci), uci].join('-')}">Testar no laboratório</a>`;
  };
  const mesa = new Mesa(el, { orient: linha.lado, navegar: ir, aoJogar, assistir: true });
  mesa.roteiro.innerHTML = roteiro(a, +idx);

  function desenhar() {
    const p = linha.pos[i], l = linha.lances[i - 1], txt = i ? nota(linha, i) : '', ds = desvios(linha, i), fim = i === n, prox = a.linhas[+idx + 1];
    mesa.mostrar(p.fen, { de: p.de, para: p.para, casas: i ? casas(txt).filter(c => c !== p.para && c !== p.de) : [], setas: rotas(txt) });
    const licao = i
      ? `<p class="lance ${i % 2 ? 'br' : 'ne'}">${numero(i - 1)} ${lance(l.san)}<i>${l.sinal || ''}</i></p><p class="nota">${texto(txt)}</p>`
      : `<p class="lance">${texto(linha.nome)}</p><p class="nota">Avance com a seta da direita, jogue os lances no tabuleiro ou aperte o botão de assistir. Cada um vem explicado.</p>`;
    const outros = ds.length ? `<div class="desvios"><h3>${fim ? 'Outras linhas seguem com' : `Esta linha segue com ${lance(linha.lances[i].san)}. Também se joga`}</h3>${
      ds.map(d => `<a href="${rota('aula', d.linha)}/${d.i}"><b>${lance(d.san)}</b> ${texto(d.linha.nome)}</a>`).join('')}</div>` : '';
    mesa.painel.innerHTML = `<div class="licao" aria-live="polite">${licao}</div><p class="recado" role="status"></p>${outros}
      ${planilha(linha.lances.map(x => x.san), i, linha.lances.map(x => x.sinal), linha.lances.map(x => x.nota))}
      <div class="acoes"><a class="bt ${fim ? 'forte' : ''}" href="${rota('treino', linha)}">Treinar esta linha</a>
        ${fim && prox ? `<a class="bt" href="${rota('aula', prox)}">Próxima: ${texto(prox.nome)}</a>` : ''}
        ${botaoRep([idLinha(a, linha)])}
        <a class="bt" href="#/explorar/${linha.lances.slice(0, i).map(x => x.uci).join('-')}">Abrir no laboratório</a>
        <a class="bt" href="#/jogar/${linha.lances.slice(0, i).map(x => x.uci).join('-') || 'inicio'}/${linha.lado}">Jogar daqui contra o computador</a></div>${blocoNota(p.fen)}`;
    centrar(mesa.painel);
  }
  mesa.painel.onclick = e => {
    const b = e.target.closest('[data-i]'); if (b) return ir(+b.dataset.i);
    if (e.target.closest('[data-rep]')) { mudarRepertorio(idLinha(a, linha), !noRepertorio(idLinha(a, linha))); mesa.roteiro.innerHTML = roteiro(a, +idx); mostrarAba(); desenhar(); mesa.painel.querySelector('[data-rep]').focus({ preventScroll: true }); }
  };
  ligarNotas(mesa.painel, () => linha.lances.slice(0, i).map(x => x.uci).join('-'));
  const mostrarAba = () => { const aba = mesa.roteiro.querySelector('[aria-current]'), faixa = aba.parentElement; faixa.scrollLeft = aba.offsetLeft - faixa.offsetLeft - 16; };
  mostrarAba(); desenhar();
  return () => mesa.fechar();
}

function fundamentos(el, a) {
  const mesa = new Mesa(el, { orient: a.lado, motor: false }), l = a.linhas[0], p = l.pos[Math.min(l.pos.length - 1, 8)];
  mesa.roteiro.innerHTML = roteiro(a, null); mesa.mostrar(p.fen, { de: p.de, para: p.para });
  const minhas = a.linhas.filter(x => x.lado === a.lado).map(x => idLinha(a, x));
  // Os planos que citam casas acendem essas casas no tabuleiro.
  const li = v => `<ul>${v.map(x => `<li${casas(x).length || rotas(x).length ? ` class="cita" tabindex="0" data-cita="${esc(x)}"` : ''}>${texto(x)}</li>`).join('')}</ul>`;
  mesa.painel.innerHTML = `<div class="fundamentos"><p class="resumo">${texto(a.resumo)}</p><p class="nota">${texto(a.ideia)}</p>
    <div class="planos"><section class="br"><h3>O que as Brancas querem</h3>${li(a.brancas)}</section><section class="ne"><h3>O que as Negras querem</h3>${li(a.negras)}</section></div>
    <p class="fraco">Passe o mouse ou toque num plano sublinhado para ver as casas no tabuleiro.</p>
    <section class="cuidado"><h3>Cuidado</h3>${li(a.cuidado)}</section>
    <div class="acoes"><a class="bt forte" href="${rota('aula', l)}">Ver ${l.tipo === 'principal' ? 'a linha principal' : texto(l.nome)}</a>${botaoRep(minhas, true)}${taticas.some(t => t.a === a.id) ? `<a class="bt" href="#/taticas/${a.id}">Táticas desta abertura</a>` : ''}</div></div>`;
  const citar = e => { const c = e.target.closest?.('[data-cita]'), t = c?.dataset.cita || ''; mesa.tab.citar(casas(t), rotas(t)); };
  mesa.painel.onclick = e => {
    const b = e.target.closest('[data-rep]'); if (!b) return;
    mudarRepertorio(minhas, !minhas.every(noRepertorio)); mesa.roteiro.innerHTML = roteiro(a, null); b.outerHTML = botaoRep(minhas, true); mesa.painel.querySelector('[data-rep]').focus({ preventScroll: true });
  };
  for (const ev of ['pointerover', 'focusin', 'click']) mesa.painel.addEventListener(ev, citar);
  mesa.painel.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') mesa.tab.citar([], []); });
  return () => mesa.fechar();
}

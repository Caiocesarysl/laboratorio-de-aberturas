// Revisão da partida, no estilo do Chess.com: cada lance classificado, precisão de cada lado e a curva de chance.
// Partidas históricas usam a análise feita no build; as partidas importadas são analisadas aqui, uma vez.
import { Chess } from 'chess.js';
import { partidas } from '../livro.js';
import { Mesa, centrar } from './mesa.js';
import { lance, numero, esc } from '../notacao.js';
import { CATEGORIAS, CATEGORIA } from '../revisao.mjs';
import { carregar, guardar, revisarPartida, idRota, REVISAO } from '../meujogo.js';

const RES = { '1-0': '1–0', '0-1': '0–1', '1/2-1/2': '½–½' };
const NOTAVEL = 'BEIRPC', ERROS = 'IRPC';
const selo = c => { const x = CATEGORIA[c]; return x ? `<span class="selo-rv" style="background:${x.cor}" title="${x.nome}">${x.sinal}</span>` : ''; };
const fmt = v => v === null || v === undefined ? '–' : v.toFixed(1).replace('.', ',');

function daPartida(id) {
  const p = partidas.find(x => x.id === id); if (!p) return null;
  return { titulo: p.titulo, brancas: p.brancas, negras: p.negras, res: RES[p.resultado], orient: p.lado, voltar: `#/partida/${p.id}`, nomeVoltar: 'A partida',
    sans: p.lances.map(l => l.san), ucis: p.lances.map(l => l.uci), pos: p.pos, rv: p.rv, rota: `#/revisao/partida/${p.id}` };
}
function doMeuJogo(id) {
  const dados = carregar(), g = dados?.partidas.find(x => idRota(x.id) === id); if (!g) return null;
  const j = new Chess(), pos = [{ fen: j.fen() }], sans = [], ucis = [];
  for (const s of g.sans.split(' ')) { try { const m = j.move(s); sans.push(m.san); ucis.push(m.lan); pos.push({ fen: j.fen(), de: m.from, para: m.to }); } catch { break; } }
  const eu = dados.usuario, ele = g.adv, res = g.res === 'e' ? '½–½' : (g.res === 'v') === (g.cor === 'w') ? '1–0' : '0–1';
  return { titulo: `Contra ${ele}`, brancas: g.cor === 'w' ? eu : ele, negras: g.cor === 'w' ? ele : eu, res, orient: g.cor, voltar: '#/meu-jogo', nomeVoltar: 'Meu jogo',
    sans, ucis, pos, rv: g.rv?.v === REVISAO ? g.rv : null, rota: `#/revisao/meu/${id}`, dados, g };
}

export function telaRevisao(el, origem, id, passo) {
  const d = origem === 'partida' ? daPartida(id) : doMeuJogo(id);
  if (!d) { location.hash = origem === 'partida' ? '#/partidas' : '#/meu-jogo'; return; }
  const n = d.sans.length; let i = Math.min(Math.max(+passo || 0, 0), n), vivo = true;
  const ir = k => { i = { ini: 0, ant: Math.max(0, i - 1), prox: Math.min(n, i + 1), fim: n }[k] ?? k; desenhar(); };
  const mesa = new Mesa(el, { orient: d.orient, navegar: ir });

  if (!d.rv) {
    mesa.mostrar(d.pos[n].fen, {});
    mesa.roteiro.innerHTML = `<a class="volta" href="${d.voltar}">${d.nomeVoltar}</a><h2>Revisão da partida</h2><p class="ficha">${esc(d.brancas)} – ${esc(d.negras)}, ${d.res}</p>`;
    mesa.painel.innerHTML = `<div class="treino"><div class="fala"><p class="lance">Analisando a partida…</p><p class="nota">O Stockfish avalia cada posição, com os dois melhores lances, para classificar todos os lances e calcular a precisão. Isso leva alguns segundos e fica guardado.</p></div>
      <progress max="${n + 1}" value="0" aria-label="Progresso da análise"></progress></div>`;
    revisarPartida(d.g, k => { const b = mesa.painel.querySelector('progress'); if (b) b.value = k; }, () => !vivo).then(rv => {
      if (!vivo || !rv) return; guardar(d.dados); d.rv = rv; montar();
    }).catch(() => { if (vivo) mesa.painel.innerHTML = '<p class="nota">Não foi possível analisar a partida agora. Tente de novo.</p>'; });
  } else montar();

  function montar() {
    const conta = (c, lado) => [...d.rv.classes].filter((x, k) => x === c && (k % 2 ? 'b' : 'w') === lado).length;
    mesa.roteiro.innerHTML = `<a class="volta" href="${d.voltar}">${d.nomeVoltar}</a><h2>Revisão da partida</h2>
      <p class="ficha">${esc(d.brancas)} – ${esc(d.negras)}, ${d.res}</p>
      <div class="precisoes"><div><small>Precisão das Brancas</small><b>${fmt(d.rv.precisao.w)}</b><span>${esc(d.brancas)}</span></div><div><small>Precisão das Negras</small><b>${fmt(d.rv.precisao.b)}</b><span>${esc(d.negras)}</span></div></div>
      <table class="resumo-rv"><tbody>${CATEGORIAS.map(x => `<tr><td>${x.nome}</td><td><button data-cat="${x.c}" data-lado="w">${conta(x.c, 'w')}</button></td><td>${selo(x.c)}</td><td><button data-cat="${x.c}" data-lado="b">${conta(x.c, 'b')}</button></td></tr>`).join('')}</tbody></table>
      <p class="fraco">Stockfish e fórmula de precisão do Lichess. Clique num número para ir aos lances daquela categoria.</p>`;
    mesa.roteiro.onclick = e => {
      const b = e.target.closest('[data-cat]'); if (!b) return;
      const ks = [...d.rv.classes].map((x, k) => k).filter(k => d.rv.classes[k] === b.dataset.cat && (k % 2 ? 'b' : 'w') === b.dataset.lado);
      if (ks.length) ir((ks.find(k => k >= i) ?? ks[0]) + 1);
    };
    mesa.painel.onclick = e => {
      const b = e.target.closest('[data-i]'); if (b) return ir(+b.dataset.i);
      const g = e.target.closest('svg.curva'); if (g) { const r = g.getBoundingClientRect(); ir(Math.round((e.clientX - r.left) / r.width * n)); }
    };
    desenhar();
  }

  function explicar(k) {
    const c = d.rv.classes[k], quem = esc(k % 2 ? d.negras : d.brancas), m = d.rv.melhores?.[k];
    const tx = {
      L: 'Faz parte da teoria conhecida desta abertura.',
      M: 'O mesmo lance que o Stockfish escolheria.',
      O: 'Praticamente tão bom quanto o melhor lance.',
      G: 'Um bom lance, mas havia uma opção um pouco melhor.',
      B: 'Um sacrifício de material que o Stockfish confirma como o melhor caminho.',
      E: m ? `O único lance bom aqui. O segundo melhor, ${lance(m[0])}, deixaria a chance de vitória de ${quem} em ${m[2]}%, em vez de ${m[1]}%.` : 'O único lance bom aqui.',
      P: m ? `O adversário tinha acabado de errar, e ${lance(m[0])} mantinha ${m[1]}% de chance para ${quem}. Depois deste lance, ficou em ${m[2]}%.` : 'O adversário tinha acabado de errar, e este lance não aproveitou.',
      '-': 'Lance de abertura fora da análise.',
    }[c];
    return tx || (m ? `A chance de vitória de ${quem} caiu de ${m[1]}% para ${m[2]}%. O melhor era ${lance(m[0])}.` : '');
  }

  function curva() {
    const s = d.rv.serie, pts = []; let ult = 50;
    for (let k = 0; k <= n; k++) { if (s[k] !== null && s[k] !== undefined) ult = s[k]; pts.push(`${k},${(100 - ult).toFixed(1)}`); }
    // Marcas como traços de largura fixa (o gráfico estica na horizontal e deformaria círculos).
    const marcas = [...d.rv.classes].map((c, k) => { if (!NOTAVEL.includes(c)) return ''; const y = 100 - (s[k + 1] ?? 50); return `<line x1="${k + 1}" y1="${y}" x2="${k + 1}" y2="${y}" stroke="${CATEGORIA[c].cor}" stroke-width="7" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`; }).join('');
    return `<svg class="curva" viewBox="0 0 ${n} 100" preserveAspectRatio="none" role="img" aria-label="Chance de vitória das Brancas ao longo da partida">
      <rect width="${n}" height="100" fill="#403d39"/><polygon points="0,100 ${pts.join(' ')} ${n},100" fill="#f0f0f0"/>
      <line x1="0" y1="50" x2="${n}" y2="50" stroke="#888" stroke-width=".4" vector-effect="non-scaling-stroke"/>
      ${marcas}<line x1="${i}" y1="0" x2="${i}" y2="100" stroke="${'#f0e85a'}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
  }

  function desenhar() {
    if (!d.rv || !vivo) return;
    const x = d.pos[i], k = i - 1, c = k >= 0 ? d.rv.classes[k] : null, cat = CATEGORIA[c];
    mesa.mostrar(x.fen, { de: x.de, para: x.para });
    // Nos erros, a seta mostra o melhor lance que havia na posição anterior.
    if (k >= 0 && ERROS.includes(c) && d.rv.melhores?.[k]) {
      try { const m = new Chess(d.pos[k].fen).move(d.rv.melhores[k][0]); mesa.tab.apontar([[m.from, m.to]]); } catch { /* sem seta */ }
    }
    const prox = (cats, de) => { for (let j = de; j < n; j++) if (cats.includes(d.rv.classes[j])) return j + 1; return null; };
    const proxErro = prox(ERROS, i), proxDestaque = prox('BE', i);
    const cabeca = k >= 0
      ? `<p class="lance ${i % 2 ? 'br' : 'ne'}">${numero(k)} ${lance(d.sans[k])} ${selo(c)}</p><p class="nota"><b style="color:${cat?.cor || 'inherit'}">${cat?.nome || ''}</b>${cat ? '. ' : ''}${explicar(k)}</p>`
      : `<p class="lance">${esc(d.titulo)}</p><p class="nota">Avance lance a lance ou clique no gráfico. Os lances marcados aparecem com o selo da categoria; nos erros, a seta mostra o que o Stockfish preferia.</p>`;
    let lista = '';
    for (let j = 0; j < n; j += 2) {
      lista += `<li><span>${j / 2 + 1}</span>`;
      for (const q of [j, j + 1]) lista += d.sans[q] ? `<button data-i="${q + 1}" ${q + 1 === i ? 'aria-current="step"' : ''}>${lance(d.sans[q])}${NOTAVEL.includes(d.rv.classes[q]) ? selo(d.rv.classes[q]) : ''}</button>` : '<span></span>';
      lista += '</li>';
    }
    mesa.painel.innerHTML = `<div class="licao" aria-live="polite">${cabeca}</div>${curva()}<ol class="planilha planilha-rv">${lista}</ol>
      <div class="acoes">${proxErro ? `<button class="bt forte" data-i="${proxErro}">Próximo erro</button>` : ''}${proxDestaque ? `<button class="bt" data-i="${proxDestaque}">Próximo lance excelente</button>` : ''}
        <a class="bt" href="#/explorar/${d.ucis.slice(0, i).join('-')}">Abrir no laboratório</a><a class="bt" href="#/jogar/${d.ucis.slice(0, i).join('-') || 'inicio'}/${d.orient}">Jogar daqui contra o computador</a></div>`;
    centrar(mesa.painel);
    history.replaceState(null, '', `${d.rota}/${i}`);
  }
  return () => { vivo = false; mesa.fechar(); };
}

// Estudo de Partidas: lista das partidas históricas, a história de cada uma, o lance a lance comentado e o "adivinhe o lance".
import { partidas, descrever } from '../livro.js';
import { miniatura } from '../tabuleiro.js';
import { Mesa, planilha, centrar } from './mesa.js';
import { rota } from './catalogo.js';
import { lance, texto, numero, casas, esc, limpo } from '../notacao.js';
import { idPartida, registro, concluir, vencida, marcarPartida } from '../progresso.js';

const filtro = { busca: '', grupo: '', jogador: '', tipo: '' }, PAGINA = 48;
const RES = { '1-0': '1–0', '0-1': '0–1', '1/2-1/2': '½–½' };
const ficha = p => `${esc(p.brancas)} – ${esc(p.negras)}, ${RES[p.resultado]}`;
// Na página da partida, cada nome leva às outras partidas do mesmo enxadrista.
const nomeLink = n => `<a href="#/partidas/${encodeURIComponent(n)}">${esc(n)}</a>`;
const fichaLinks = p => `${nomeLink(p.brancas)} – ${nomeLink(p.negras)}, ${RES[p.resultado]}`;
const cor = l => l === 'w' ? 'as Brancas' : 'as Negras';
const achar = id => partidas.find(x => x.id === id);
// Enxadristas para o filtro: quem tem pelo menos 3 partidas, do maior número para o menor.
const contagem = new Map();
for (const p of partidas) for (const n of new Set([p.brancas, p.negras])) contagem.set(n, (contagem.get(n) || 0) + 1);
const enxadristas = [...contagem].filter(([, c]) => c >= 3).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
const comentadas = partidas.filter(p => p.comentada).length;

export function listaPartidas(el, jogador) {
  if (jogador !== undefined) { filtro.jogador = jogador; filtro.grupo = ''; filtro.tipo = ''; filtro.busca = ''; }
  const id = idPartida, rev = partidas.filter(p => vencida(id(p))), feitas = partidas.filter(p => registro(id(p))?.melhor !== undefined);
  const grupos = [...new Set(partidas.map(p => p.grupo))];
  const retomar = rev.length
    ? `<p><b>${rev.length} ${rev.length === 1 ? 'partida' : 'partidas'} para revisar hoje</b><br>${feitas.length} já jogadas no modo adivinhe</p><a class="bt forte" href="#/adivinhe/${rev[0].id}">Revisar agora</a>`
    : feitas.length ? `<p><b>Nada para revisar hoje</b><br>${feitas.length} ${feitas.length === 1 ? 'partida já jogada' : 'partidas já jogadas'} no modo adivinhe</p>`
      : '<p><b>Primeira vez aqui?</b><br>A Partida da Ópera é a melhor aula de desenvolvimento.</p><a class="bt forte" href="#/partida/opera">Começar pela Ópera</a>';
  el.innerHTML = `<div class="catalogo"><header class="abre"><div><h1>Estude as partidas que fizeram história</h1>
      <p>${partidas.length.toLocaleString('pt-BR')} partidas dos grandes enxadristas, de ${Math.min(...partidas.map(p => p.ano))} a ${Math.max(...partidas.map(p => p.ano))}. ${comentadas} delas têm contexto, ideia central e os momentos decisivos comentados; as outras formam o acervo, para rever lance a lance com o Stockfish e jogar no modo adivinhe.</p></div>
      <div class="retomar">${retomar}</div></header>
    <form class="filtros" role="search"><input type="search" name="busca" placeholder="Buscar jogador, ano, torneio ou abertura" aria-label="Buscar partida" value="${esc(filtro.busca)}">
      <select name="jogador" aria-label="Enxadrista"><option value="">Todos os enxadristas</option>${enxadristas.map(([n, c]) => `<option value="${esc(n)}">${esc(n)} (${c})</option>`).join('')}</select>
      <select name="grupo" aria-label="Época"><option value="">Todas as épocas</option>${grupos.map(g => `<option>${esc(g)}</option>`).join('')}</select>
      <select name="tipo" aria-label="Tipo"><option value="">Comentadas e acervo</option><option value="c">Só as comentadas</option><option value="a">Só o acervo</option></select></form>
    <p class="contagem fraco" aria-live="polite"></p><div class="grupos"></div></div>`;
  const f = el.querySelector('form'), alvo = el.querySelector('.grupos'), cont = el.querySelector('.contagem');
  f.grupo.value = filtro.grupo; f.jogador.value = filtro.jogador; f.tipo.value = filtro.tipo; f.onsubmit = e => e.preventDefault();
  let limite = PAGINA;
  f.oninput = () => { Object.assign(filtro, { grupo: f.grupo.value, busca: f.busca.value, jogador: f.jogador.value, tipo: f.tipo.value }); limite = PAGINA; listar(); };
  alvo.onclick = e => { if (e.target.closest('[data-mais]')) { limite += PAGINA; listar(); } };
  function listar() {
    const b = limpo(filtro.busca.trim()).split(/\s+/).filter(Boolean);
    const achadas = partidas.filter(p => {
      if (filtro.grupo && p.grupo !== filtro.grupo || filtro.jogador && p.brancas !== filtro.jogador && p.negras !== filtro.jogador) return false;
      if (filtro.tipo === 'c' && !p.comentada || filtro.tipo === 'a' && p.comentada) return false;
      const tudo = limpo([p.titulo, p.brancas, p.negras, p.evento, p.ano, p.abertura?.[0], p.abertura?.[1], p.abertura?.[2]].join(' '));
      return b.every(x => tudo.includes(x));
    }).sort((x, y) => grupos.indexOf(x.grupo) - grupos.indexOf(y.grupo) || y.comentada - x.comentada || x.ano - y.ano);
    cont.textContent = achadas.length ? `${achadas.length.toLocaleString('pt-BR')} ${achadas.length === 1 ? 'partida' : 'partidas'}${filtro.jogador ? ` de ${filtro.jogador}` : ''}` : '';
    const sec = new Map();
    for (const p of achadas.slice(0, limite)) sec.set(p.grupo, [...(sec.get(p.grupo) || []), p]);
    alvo.innerHTML = ([...sec].map(([n, ps]) => `<section><h2>${esc(n)}</h2><div class="grade">${ps.map(cartao).join('')}</div></section>`).join('')
      + (achadas.length > limite ? `<p class="mais"><button class="bt" data-mais>Mostrar mais ${Math.min(PAGINA, achadas.length - limite)} de ${achadas.length - limite} restantes</button></p>` : ''))
      || '<p class="vazio">Nenhuma partida encontrada. Tente o sobrenome de um jogador, um ano ou o nome de uma abertura.</p>';
  }
  listar();
}

function cartao(p) {
  const r = registro(idPartida(p)), fim = p.pos.at(-1);
  const estado = r?.melhor !== undefined ? ` Seu melhor: ${r.melhor}%.` : '';
  return `<a class="aula partida" href="#/partida/${p.id}">${miniatura(fim.fen, p.lado)}<div><h3>${esc(p.titulo)}${p.comentada ? ' <span class="selo">Comentada</span>' : ''}</h3><p>${ficha(p)}</p>
    <small>${p.evento ? `${esc(p.evento)}, ` : ''}${p.ano}.${p.abertura ? ` ${esc(p.abertura[1])}.` : ''}${estado}</small></div></a>`;
}

function roteiro(p, atual) {
  const m = on => on ? 'aria-current="page"' : '', r = registro(idPartida(p));
  return `<a class="volta" href="#/partidas">Todas as partidas</a><h2>${esc(p.titulo)}</h2>
    <p class="ficha">${fichaLinks(p)}<br><small>${p.evento ? `${esc(p.evento)}, ` : ''}${p.ano}</small></p>
    <nav aria-label="Roteiro da partida">
      <a href="#/partida/${p.id}" ${m(atual === 'historia')}><b>A história</b><small>Contexto e lições</small></a>
      <a href="#/partida/${p.id}/0" ${m(atual === 'lances')}><b>Lance a lance</b><small>${p.comentada ? `${p.lances.filter(l => l.nota).length} momentos comentados` : 'Sem comentários, com Stockfish'}</small></a>
      <a href="#/adivinhe/${p.id}" ${m(atual === 'adivinhe')}><b>Adivinhe o lance</b><small>${r?.melhor !== undefined ? `Seu melhor: ${r.melhor}%` : `Você joga com ${cor(p.lado)}`}</small></a></nav>`;
}

export function telaPartida(el, id, passo) {
  const p = achar(id); if (!p) { location.hash = '#/partidas'; return; }
  if (passo === undefined) return historia(el, p);
  const n = p.lances.length, comentados = p.lances.flatMap((l, k) => l.nota ? [k + 1] : []);
  let i = Math.min(Math.max(+passo || 0, 0), n);
  const ir = k => { i = { ini: 0, ant: Math.max(0, i - 1), prox: Math.min(n, i + 1), fim: n }[k] ?? k; desenhar(); };
  // Jogar o lance da partida avança; outro lance pode ser testado no laboratório.
  const aoJogar = m => {
    const uci = m.from + m.to + (m.promotion || ''); if (p.lances[i]?.uci === uci) return ir('prox');
    mesa.painel.querySelector('.recado').innerHTML = `Na partida foi jogado outro lance. <a href="#/explorar/${[...p.lances.slice(0, i).map(l => l.uci), uci].join('-')}">Testar o seu no laboratório</a>`;
  };
  const mesa = new Mesa(el, { orient: p.lado, navegar: ir, aoJogar });
  mesa.roteiro.innerHTML = roteiro(p, 'lances');

  function desenhar() {
    const x = p.pos[i], l = p.lances[i - 1], prox = comentados.find(k => k > i);
    const txt = i ? l.nota || descrever(x.mov, p.pos[i - 1].san?.includes('+')) : '';
    mesa.mostrar(x.fen, { de: x.de, para: x.para, casas: l?.nota ? casas(txt).filter(c => c !== x.para && c !== x.de) : [] });
    const cabeca = i
      ? `<p class="lance ${i % 2 ? 'br' : 'ne'}">${numero(i - 1)} ${lance(l.san)}</p><p class="nota${l.nota ? '' : ' auto'}">${texto(txt)}</p>`
      : `<p class="lance">${esc(p.titulo)}</p><p class="nota">${texto(p.ideia)}</p>${p.abertura ? `<p class="fraco">Abertura: ${esc(p.abertura[1])} (${p.abertura[0]})</p>` : ''}`;
    const fim = i === n ? `<p class="fim-partida">Fim da partida: ${ficha(p)}.</p>` : '';
    mesa.painel.innerHTML = `<div class="licao" aria-live="polite">${cabeca}${fim}</div><p class="recado" role="status"></p>
      ${planilha(p.lances.map(x => x.san), i, [], p.lances.map(x => x.nota))}
      <div class="acoes">${prox ? `<button class="bt forte" data-i="${prox}">Próximo momento comentado</button>` : ''}
        <a class="bt ${prox ? '' : 'forte'}" href="#/adivinhe/${p.id}">Adivinhe o lance</a>
        <a class="bt" href="#/explorar/${p.lances.slice(0, i).map(x => x.uci).join('-')}">Abrir no laboratório</a></div>`;
    centrar(mesa.painel);
    history.replaceState(null, '', `#/partida/${p.id}/${i}`);
  }
  mesa.painel.onclick = e => { const b = e.target.closest('[data-i]'); if (b) ir(+b.dataset.i); };
  desenhar();
  return () => mesa.fechar();
}

function historia(el, p) {
  const mesa = new Mesa(el, { orient: p.lado, motor: false }), f = p.pos.at(-1), u = p.lances.at(-1);
  mesa.roteiro.innerHTML = roteiro(p, 'historia'); mesa.mostrar(f.fen, { de: f.de, para: f.para });
  const aula = p.aula ? `<a class="bt" href="${rota('aula', p.aula.l)}/${p.aula.i}">Estudar a abertura: ${texto(p.aula.a.nome)}</a>` : '';
  const ab = `${p.abertura ? `Abertura: ${esc(p.abertura[1])} (${p.abertura[0]}). ` : ''}No tabuleiro, a posição final, depois de ${numero(p.lances.length - 1)} ${lance(u.san)}.`;
  const lados = ['w', 'b'].map(l => `<a class="bt" href="#/adivinhe/${p.id}/${l}">Adivinhe jogando com ${cor(l)}</a>`).join('');
  mesa.painel.innerHTML = p.comentada
    ? `<div class="fundamentos"><p class="nota">${texto(p.contexto)}</p>
      <section><h3>A ideia central</h3><p class="nota">${texto(p.ideia)}</p></section><p class="fraco">${ab}</p>
      <section class="cuidado"><h3>O que aprender com ela</h3><ul>${p.licoes.map(x => `<li>${texto(x)}</li>`).join('')}</ul></section>
      <div class="acoes"><a class="bt forte" href="#/partida/${p.id}/0">Ver lance a lance</a>${lados}${aula}</div></div>`
    : `<div class="fundamentos"><p class="resumo">${ficha(p)}</p><p class="nota">${p.evento ? `${esc(p.evento)}, ` : ''}${p.ano}. ${Math.ceil(p.lances.length / 2)} lances.</p>
      <p class="fraco">${ab}</p>
      <p class="nota">Esta partida é do acervo: os lances foram conferidos, mas ela não tem comentários. Reveja lance a lance com a Análise ligada para ver o que o Stockfish acha de cada momento, ou teste o que aprendeu no modo adivinhe.</p>
      <div class="acoes"><a class="bt forte" href="#/partida/${p.id}/0">Ver lance a lance</a>${lados}${aula}</div></div>`;
  return () => mesa.fechar();
}

export function telaAdivinhe(el, id, escolhido) {
  const p = achar(id); if (!p) { location.hash = '#/partidas'; return; }
  const lado = ['w', 'b'].includes(escolhido) ? escolhido : p.lado, quem = esc(lado === 'w' ? p.brancas : p.negras);
  const n = p.lances.length, meu = k => (k % 2 === 0) === (lado === 'w');
  // Começa no lance "desde" do lado escolhido; em partidas curtas, recua até sobrar lance para jogar.
  let ini = (p.desde - 1) * 2 + (lado === 'w' ? 0 : 1);
  while (ini >= n && ini > 1) ini -= 2;
  const total = p.lances.filter((_, k) => k >= ini && meu(k)).length;
  let i = ini, acertos = 0, tentativas = 0, vivo = true, timer;
  const mesa = new Mesa(el, { orient: lado, motor: false, aoJogar: jogar });
  mesa.roteiro.innerHTML = roteiro(p, 'adivinhe');

  const por = () => { const x = p.pos[i]; mesa.mostrar(x.fen, { de: x.de, para: x.para }); };
  const DICA = '<button class="bt" data-dica>Mostrar o lance</button>';
  function quadro(titulo, corpo, classe = '', acoes = '') {
    const feitos = p.lances.slice(ini, i).filter((_, k) => meu(k + ini)).length;
    mesa.painel.innerHTML = `<div class="treino ${classe}"><p class="rotulo">Você joga com ${cor(lado)}, no lugar de ${quem}</p>
      <progress max="${total}" value="${feitos}" aria-label="Progresso na partida"></progress>
      <p class="placar">${acertos} de ${feitos} ${feitos === 1 ? 'lance acertado' : 'lances acertados'} de primeira</p>
      <div class="fala" aria-live="polite"><p class="lance">${titulo}</p><p class="nota">${corpo}</p></div><div class="acoes">${acoes}</div></div>`;
  }
  const resposta = k => { const l = p.lances[k - 1]; return `<b>${numero(k - 1)} ${lance(l.san)}</b> ${l.nota ? texto(l.nota) : ''}`; };

  function vez() {
    if (!vivo) return;
    if (i >= n) return fim();
    por(); mesa.tab.livre = meu(i);
    if (!meu(i)) { timer = setTimeout(() => { i++; vez(); }, 600); return; }
    tentativas = 0;
    quadro(`Sua vez: ${numero(i)}`, i > ini ? `O adversário jogou ${resposta(i)}` : `A partida chegou a esta posição. O que ${quem} jogou aqui?`, '', DICA);
  }
  function mostrar() {
    const l = p.lances[i]; tentativas = 2;
    mesa.tab.apontar([[l.uci.slice(0, 2), l.uci.slice(2, 4)]]);
    quadro(`Na partida: ${lance(l.san)}`, l.nota ? texto(l.nota) : 'Jogue o lance indicado pela seta para continuar.', 'dica');
  }
  function jogar(m) {
    const l = p.lances[i], uci = m.from + m.to + (m.promotion || ''); if (!l || !meu(i)) return;
    if (uci !== l.uci) {
      mesa.tab.errar(m.to);
      if (tentativas >= 2) return;
      if (++tentativas >= 2) return mostrar();
      return quadro('Não foi esse', 'Pense no que a posição pede e tente de novo. No próximo erro eu mostro o lance.', 'erro', DICA);
    }
    if (!tentativas) acertos++;
    i++; por(); mesa.tab.livre = false;
    quadro(`${lance(l.san)}, ${tentativas ? 'esse mesmo' : 'acertou de primeira'}`, l.nota ? texto(l.nota) : 'Foi o lance da partida.', 'certo', '<button class="bt forte" data-segue>Continuar</button>');
    mesa.painel.querySelector('[data-segue]').focus({ preventScroll: true });
  }
  function fim() {
    const pct = Math.round(acertos / total * 100), bom = pct >= 70, dias = concluir(idPartida(p), bom), prox = partidas[partidas.indexOf(p) + 1];
    marcarPartida(idPartida(p), pct); por(); mesa.tab.livre = false; mesa.roteiro.innerHTML = roteiro(p, 'adivinhe');
    quadro(`${pct}% de acerto`, `Você acertou ${acertos} de ${total} lances de primeira. ${bom ? 'Ótimo trabalho.' : 'Rever os comentários ajuda a fixar as ideias.'} Volte a ela ${dias === 1 ? 'amanhã' : `em ${dias} dias`} para revisar.`, 'certo',
      `${prox ? `<a class="bt ${bom ? 'forte' : ''}" href="#/partida/${prox.id}">Próxima: ${esc(prox.titulo)}</a>` : ''}<button class="bt ${bom ? '' : 'forte'}" data-de-novo>Jogar de novo</button><a class="bt" href="#/adivinhe/${p.id}/${lado === 'w' ? 'b' : 'w'}">Jogar com ${cor(lado === 'w' ? 'b' : 'w')}</a><a class="bt" href="#/partida/${p.id}/0">Rever lance a lance</a>`);
  }
  mesa.painel.onclick = e => {
    if (e.target.closest('[data-dica]')) mostrar();
    else if (e.target.closest('[data-segue]')) vez();
    else if (e.target.closest('[data-de-novo]')) { i = ini; acertos = 0; vez(); }
  };
  vez();
  return () => { vivo = false; clearTimeout(timer); mesa.fechar(); };
}

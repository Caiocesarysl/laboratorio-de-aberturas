// Estudo de Partidas: lista das partidas históricas, a história de cada uma, o lance a lance comentado e o "adivinhe o lance".
import { Chess } from 'chess.js';
import { partidas, descrever } from '../livro.js';
import { Analista, cp, chance } from '../analista.js';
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
// Momentos críticos (Stockfish): sinal na planilha e explicação no lance a lance.
const SINAL = { u: '!', p: '!', e: '?', g: '??' };
const sinais = p => p.lances.map((_, k) => SINAL[p.crit.get(k)?.t] || '');
const jogadorDe = (p, k) => esc(k % 2 ? p.negras : p.brancas);
export function textoCritico(p, k) {
  const c = p.crit.get(k); if (!c) return '';
  const quem = jogadorDe(p, k), alt = c.alt ? lance(c.alt) : 'outro lance';
  return {
    u: `<b>Lance decisivo.</b> Segundo o Stockfish, era o único lance bom aqui: o segundo melhor, ${alt}, deixaria a chance de vitória de ${quem} em ${c.c2}%, em vez de ${c.c1}%.`,
    p: `<b>Aproveitou o erro.</b> ${quem} achou o lance que castiga o erro anterior. O segundo melhor, ${alt}, deixaria a chance em ${c.c2}%, em vez de ${c.c1}%.`,
    e: `<b>Erro, segundo o Stockfish.</b> Depois deste lance, a chance de vitória de ${quem} caiu de ${c.c1}% para ${c.c2}%. O melhor era ${alt}.`,
    g: `<b>Erro grave, segundo o Stockfish.</b> Depois deste lance, a chance de vitória de ${quem} caiu de ${c.c1}% para ${c.c2}%. O melhor era ${alt}.`,
  }[c.t];
}
const decisivos = (p, lado) => [...p.crit].filter(([k, c]) => (c.t === 'u' || c.t === 'p') && (k % 2 === 0) === (lado === 'w')).map(([k]) => k).sort((a, b) => a - b);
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
  const estado = r?.melhor !== undefined ? ` Sua melhor nota: ${r.melhor}.` : '';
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
      ${p.rv ? `<a href="#/revisao/partida/${p.id}"><b>Revisão da partida</b><small>Precisão ${String(p.rv.precisao.w ?? '–').replace('.', ',')} × ${String(p.rv.precisao.b ?? '–').replace('.', ',')}</small></a>` : ''}
      <a href="#/adivinhe/${p.id}" ${m(atual === 'adivinhe')}><b>Adivinhe o lance</b><small>${r?.melhor !== undefined ? `Sua melhor nota: ${r.melhor}` : 'Nota de 0 a 100 pelo Stockfish'}</small></a></nav>`;
}

export function telaPartida(el, id, passo) {
  const p = achar(id); if (!p) { location.hash = '#/partidas'; return; }
  if (passo === undefined) return historia(el, p);
  const n = p.lances.length, comentados = p.lances.flatMap((l, k) => l.nota || p.crit.has(k) ? [k + 1] : []);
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
    const txt = i ? l.nota || (p.crit.has(i - 1) ? '' : descrever(x.mov, p.pos[i - 1].san?.includes('+'))) : '', crit = i ? textoCritico(p, i - 1) : '';
    mesa.mostrar(x.fen, { de: x.de, para: x.para, casas: l?.nota ? casas(txt).filter(c => c !== x.para && c !== x.de) : [] });
    const cabeca = i
      ? `<p class="lance ${i % 2 ? 'br' : 'ne'}">${numero(i - 1)} ${lance(l.san)}<i>${SINAL[p.crit.get(i - 1)?.t] || ''}</i></p>${txt ? `<p class="nota${l.nota ? '' : ' auto'}">${texto(txt)}</p>` : ''}${crit ? `<p class="nota critico">${crit}</p>` : ''}`
      : `<p class="lance">${esc(p.titulo)}</p><p class="nota">${p.ideia ? texto(p.ideia) : `${ficha(p)}. ${p.crit.size ? `O Stockfish marcou ${p.crit.size} momentos críticos: use o botão abaixo para ir de um a outro.` : 'Avance com a seta da direita ou jogue os lances no tabuleiro.'}`}</p>${p.abertura ? `<p class="fraco">Abertura: ${esc(p.abertura[1])} (${p.abertura[0]})</p>` : ''}`;
    const fim = i === n ? `<p class="fim-partida">Fim da partida: ${ficha(p)}.</p>` : '';
    mesa.painel.innerHTML = `<div class="licao" aria-live="polite">${cabeca}${fim}</div><p class="recado" role="status"></p>
      ${planilha(p.lances.map(x => x.san), i, sinais(p), p.lances.map((x, k) => x.nota || p.crit.has(k)))}
      <div class="acoes">${prox ? `<button class="bt forte" data-i="${prox}">${p.comentada ? 'Próximo momento comentado' : 'Próximo momento crítico'}</button>` : ''}
        <a class="bt ${prox ? '' : 'forte'}" href="#/adivinhe/${p.id}">Adivinhe o lance</a>
        <a class="bt" href="#/explorar/${p.lances.slice(0, i).map(x => x.uci).join('-')}">Abrir no laboratório</a>
        <a class="bt" href="#/jogar/${p.lances.slice(0, i).map(x => x.uci).join('-') || 'inicio'}/${p.lado}">Assumir daqui contra o computador</a></div>`;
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
  const lados = ['w', 'b'].map(l => { const d = decisivos(p, l).length;
    return `${d ? `<a class="bt" href="#/adivinhe/${p.id}/${l}/c">${d === 1 ? 'Só o momento crítico' : `Só os ${d} momentos críticos`} ${cor(l).replace('as ', 'das ')}</a>` : ''}<a class="bt" href="#/adivinhe/${p.id}/${l}">Adivinhe a partida inteira com ${cor(l)}</a>`; }).join('');
  mesa.painel.innerHTML = p.comentada
    ? `<div class="fundamentos"><p class="nota">${texto(p.contexto)}</p>
      <section><h3>A ideia central</h3><p class="nota">${texto(p.ideia)}</p></section><p class="fraco">${ab}</p>
      <section class="cuidado"><h3>O que aprender com ela</h3><ul>${p.licoes.map(x => `<li>${texto(x)}</li>`).join('')}</ul></section>
      <div class="acoes"><a class="bt forte" href="#/partida/${p.id}/0">Ver lance a lance</a>${p.rv ? `<a class="bt forte" href="#/revisao/partida/${p.id}">Revisão da partida</a>` : ''}${lados}${aula}</div></div>`
    : `<div class="fundamentos"><p class="resumo">${ficha(p)}</p><p class="nota">${p.evento ? `${esc(p.evento)}, ` : ''}${p.ano}. ${Math.ceil(p.lances.length / 2)} lances.</p>
      <p class="fraco">${ab}</p>
      <p class="nota">Esta partida é do acervo: os lances foram conferidos, mas ela não tem comentários. Reveja lance a lance com a Análise ligada para ver o que o Stockfish acha de cada momento, ou teste o que aprendeu no modo adivinhe.</p>
      <div class="acoes"><a class="bt forte" href="#/partida/${p.id}/0">Ver lance a lance</a>${p.rv ? `<a class="bt forte" href="#/revisao/partida/${p.id}">Revisão da partida</a>` : ''}${lados}${aula}</div></div>`;
  return () => mesa.fechar();
}

// Adivinhe o lance com nota: cada lance vale de 0 a 10. O lance do mestre vale 10; outro lance é medido
// pelo Stockfish contra o do mestre (chance de vitória, mesma profundidade), e a partida segue com o lance da partida.
const NOTA_PROF = 12;
// Até 3 pontos de chance de diferença vale 10; depois cai 1 ponto a cada 2,2 (25 pontos perdidos = 0).
export function notaDoLance(dif) { return dif <= 3 ? 10 : Math.max(0, Math.round(10 - (dif - 3) / 2.2)); }
const ROTULO = n => n === 10 ? 'tão bom quanto o do mestre' : n >= 7 ? 'quase tão bom' : n >= 4 ? 'pior que o do mestre' : 'um erro';
const sanDe = (fen, uci) => { try { return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san; } catch { return uci; } };
const fenApos = (fen, uci) => { const j = new Chess(fen); j.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); return j.fen(); };

export function telaAdivinhe(el, id, escolhido, modo) {
  const p = achar(id); if (!p) { location.hash = '#/partidas'; return; }
  const lado = ['w', 'b'].includes(escolhido) ? escolhido : p.lado, quem = esc(lado === 'w' ? p.brancas : p.negras);
  const n = p.lances.length, meu = k => (k % 2 === 0) === (lado === 'w');
  // Começa no lance "desde" do lado escolhido; em partidas curtas, recua até sobrar lance para jogar.
  let ini = (p.desde - 1) * 2 + (lado === 'w' ? 0 : 1);
  while (ini >= n && ini > 1) ini -= 2;
  // Modo "c": só os lances decisivos do lado escolhido; entre eles a partida avança sozinha.
  const alvos = modo === 'c' ? decisivos(p, lado) : null;
  if (alvos) ini = alvos.length ? alvos[0] : n;
  const total = alvos ? alvos.length : p.lances.filter((_, k) => k >= ini && meu(k)).length;
  let i = ini, pontos = 0, jogados = 0, exatos = 0, bons = 0, dica = false, conferindo = false, vivo = true, timer;
  const analista = new Analista();
  const mesa = new Mesa(el, { orient: lado, motor: false, aoJogar: jogar });
  mesa.roteiro.innerHTML = roteiro(p, 'adivinhe');

  const por = () => { const x = p.pos[i]; mesa.mostrar(x.fen, { de: x.de, para: x.para }); };
  const DICA = '<button class="bt" data-dica>Mostrar o lance (0 pontos)</button>';
  function quadro(titulo, corpo, classe = '', acoes = '') {
    mesa.painel.innerHTML = `<div class="treino ${classe}"><p class="rotulo">Você joga com ${cor(lado)}, no lugar de ${quem}</p>
      <progress max="${total}" value="${jogados}" aria-label="Progresso na partida"></progress>
      <p class="placar">${jogados ? `<b>${pontos}</b> de ${jogados * 10} pontos · ${exatos} ${exatos === 1 ? 'lance igual' : 'lances iguais'} ao do mestre` : `${total} lances para jogar, cada um vale até 10 pontos`}</p>
      <div class="fala" aria-live="polite"><p class="lance">${titulo}</p><p class="nota">${corpo}</p></div><div class="acoes">${acoes}</div></div>`;
  }
  const resposta = k => { const l = p.lances[k - 1]; return `<b>${numero(k - 1)} ${lance(l.san)}</b>${l.nota ? ` ${texto(l.nota)}` : ''}`; };

  function vez() {
    if (!vivo) return;
    if (alvos && i < n && !alvos.includes(i)) { const prox = alvos.find(k => k > i); i = prox ?? n; }
    if (i >= n) return fim();
    por(); mesa.tab.livre = meu(i);
    if (!meu(i)) { timer = setTimeout(() => { i++; vez(); }, 600); return; }
    dica = false;
    if (alvos) {
      const c = p.crit.get(i), aviso = c.t === 'p' ? ' O adversário acabou de errar.' : ' Aqui só um lance resolve.';
      return quadro(`Momento crítico ${alvos.indexOf(i) + 1} de ${total}: ${numero(i)}`, `A partida chegou até aqui depois de ${resposta(i)}.${aviso} O que ${quem} jogou?`, '', DICA);
    }
    quadro(`Sua vez: ${numero(i)}`, i > ini ? `O adversário jogou ${resposta(i)}` : `A partida chegou a esta posição. O que ${quem} jogou aqui?`, '', DICA);
  }
  function mostrar() {
    const l = p.lances[i]; dica = true;
    mesa.tab.apontar([[l.uci.slice(0, 2), l.uci.slice(2, 4)]]);
    quadro(`Na partida: ${lance(l.san)}`, `${l.nota ? `${texto(l.nota)} ` : ''}Jogue o lance da seta para continuar. Este lance não vale pontos.`, 'dica');
  }

  async function jogar(m) {
    const l = p.lances[i], uci = m.from + m.to + (m.promotion || ''), fen = p.pos[i].fen;
    if (!l || !meu(i) || conferindo) return;
    if (dica && uci !== l.uci) { mesa.tab.errar(m.to); return; }
    mesa.tab.livre = false;
    if (uci === l.uci) return pontuar(dica ? 0 : 10, l, null);
    conferindo = true; quadro('Conferindo com o Stockfish…', `Você jogou ${lance(sanDe(fen, uci))}. O motor está comparando com o lance de ${quem}.`);
    const aposSeu = fenApos(fen, uci);
    const a = await analista.avaliar(aposSeu, NOTA_PROF).catch(() => null), b = a && await analista.avaliar(p.pos[i + 1].fen, NOTA_PROF).catch(() => null);
    conferindo = false;
    if (!vivo || p.lances[i] !== l) return;
    if (!a || !b) return pontuar(0, l, { uci, san: sanDe(fen, uci), falhou: true });
    const seu = chance(-cp(a)), mestre = chance(-cp(b));
    pontuar(notaDoLance(mestre - seu), l, { uci, san: sanDe(fen, uci), seu: Math.round(seu), mestre: Math.round(mestre), refut: a.melhor && sanDe(aposSeu, a.melhor) });
  }

  function pontuar(nota, l, outro) {
    pontos += nota; jogados++;
    if (!outro && !dica) exatos++; else if (outro && nota === 10) bons++;
    i++; por(); mesa.tab.livre = false;
    if (outro) mesa.tab.apontar([[outro.uci.slice(0, 2), outro.uci.slice(2, 4)]]);
    let titulo, corpo;
    if (!outro) { titulo = `${lance(l.san)}: ${dica ? 'lance da partida' : 'o lance do mestre'} (${nota}/10)`; corpo = l.nota ? texto(l.nota) : 'Foi o lance da partida.'; }
    else if (outro.falhou) { titulo = `${lance(outro.san)}: sem nota`; corpo = `O motor não conseguiu avaliar agora. Na partida foi jogado ${lance(l.san)}.${l.nota ? ` ${texto(l.nota)}` : ''}`; }
    else {
      const melhor = outro.seu >= outro.mestre + 3;
      titulo = `${lance(outro.san)}: ${melhor ? 'melhor que o do mestre, segundo o motor' : ROTULO(nota)} (${nota}/10)`;
      corpo = `Na partida, ${quem} jogou <b>${lance(l.san)}</b>, que já está no tabuleiro; a seta mostra o seu lance. O Stockfish dá ${outro.seu}% de chance de vitória depois do seu lance e ${outro.mestre}% depois do lance da partida.${nota < 10 && outro.refut ? ` Contra o seu lance, a melhor resposta seria ${lance(outro.refut)}.` : ''}${l.nota ? `<br><br><b>Sobre ${lance(l.san)}:</b> ${texto(l.nota)}` : ''}`;
    }
    quadro(titulo, corpo, nota >= 7 ? 'certo' : nota >= 4 ? '' : 'erro', '<button class="bt forte" data-segue>Continuar</button>');
    mesa.painel.querySelector('[data-segue]').focus({ preventScroll: true });
  }

  function fim() {
    const nota = Math.round(pontos / (total * 10) * 100), bom = nota >= 70, dias = concluir(idPartida(p), bom), prox = partidas[partidas.indexOf(p) + 1];
    marcarPartida(idPartida(p), nota); por(); mesa.tab.livre = false; mesa.roteiro.innerHTML = roteiro(p, 'adivinhe');
    const faixa = nota >= 90 ? 'Excelente: você pensou como o mestre.' : nota >= 70 ? 'Muito bom.' : nota >= 50 ? 'Bom começo. Rever os momentos em que a nota caiu ajuda a fixar as ideias.' : 'Esta partida pede mais estudo: veja o lance a lance e tente de novo.';
    quadro(`Nota ${nota} de 100`, `Você fez ${pontos} de ${total * 10} pontos: ${exatos} ${exatos === 1 ? 'lance igual' : 'lances iguais'} ao do mestre${bons ? ` e ${bons} ${bons === 1 ? 'outro tão bom' : 'outros tão bons'} quanto, segundo o Stockfish` : ''}. ${faixa} Volte a ela ${dias === 1 ? 'amanhã' : `em ${dias} dias`} para revisar.`, bom ? 'certo' : '',
      `${prox ? `<a class="bt ${bom ? 'forte' : ''}" href="#/partida/${prox.id}">Próxima: ${esc(prox.titulo)}</a>` : ''}<button class="bt ${bom ? '' : 'forte'}" data-de-novo>Jogar de novo</button><a class="bt" href="#/adivinhe/${p.id}/${lado === 'w' ? 'b' : 'w'}">Jogar com ${cor(lado === 'w' ? 'b' : 'w')}</a><a class="bt" href="#/partida/${p.id}/0">Rever lance a lance</a>`);
  }
  mesa.painel.onclick = e => {
    if (e.target.closest('[data-dica]')) mostrar();
    else if (e.target.closest('[data-segue]')) vez();
    else if (e.target.closest('[data-de-novo]')) { i = ini; pontos = jogados = exatos = bons = 0; vez(); }
  };
  vez();
  return () => { vivo = false; clearTimeout(timer); analista.fechar(); mesa.fechar(); };
}

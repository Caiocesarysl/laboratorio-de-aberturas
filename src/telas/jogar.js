// Jogar contra o computador a partir de qualquer posição (dada pelos lances desde o início, em UCI).
import { Chess } from 'chess.js';
import { Mesa, planilha, centrar } from './mesa.js';
import { lance, numero, esc } from '../notacao.js';
import { nomeAtual, consultar } from '../livro.js';
import { Analista } from '../analista.js';
import { prefs, salvarPref } from '../progresso.js';

// Níveis: Skill Level do Stockfish e profundidade máxima da busca.
export const NIVEIS = [
  { nome: 'Iniciante', forca: 0, prof: 1 }, { nome: 'Casual', forca: 3, prof: 2 }, { nome: 'Intermediário', forca: 6, prof: 4 },
  { nome: 'Clube', forca: 9, prof: 6 }, { nome: 'Forte', forca: 12, prof: 8 }, { nome: 'Muito forte', forca: 15, prof: 10 },
  { nome: 'Mestre', forca: 18, prof: 13 }, { nome: 'Máximo', forca: 20, prof: 18 },
];
const deUci = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
const cor = l => l === 'w' ? 'Brancas' : 'Negras';

// Lance de livro: sorteia entre as continuações com nome, dando mais peso às que têm mais variantes.
// Ficam de fora as raridades (menos de 8% da continuação principal).
function doLivro(fen) {
  const ls = consultar(fen)?.lances || []; if (!ls.length) return null;
  const bons = ls.filter(x => x.n >= ls[0].n * .08); let r = Math.random() * bons.reduce((s, x) => s + x.n, 0);
  const san = (bons.find(x => (r -= x.n) <= 0) || bons[0]).san;
  try { return new Chess(fen).move(san).lan; } catch { return null; }
}

export function telaJogar(el, caminho, escolhida) {
  // Aberto pelo menu, sem posição: continua a partida que ficou pela metade, se houver.
  const guardada = prefs.jogo;
  if (!caminho && guardada?.u) { caminho = guardada.c; escolhida = guardada.v; }
  caminho ||= 'inicio';
  const ucis = caminho !== 'inicio' ? caminho.split('-').filter(Boolean) : [];
  // Posição de partida: aplica os lances; um lance inválido corta o caminho ali.
  const base = new Chess(), inicio = [];
  for (const u of ucis) { try { inicio.push(base.move(deUci(u))); } catch { break; } }
  const voce = ['w', 'b'].includes(escolhida) ? escolhida : base.turn();
  // geracao muda a cada recomeço: respostas do motor de uma partida anterior são descartadas.
  // ver: índice do lance que você está revendo; null quando o tabuleiro mostra a posição atual.
  let jogo, hist, pensando = false, vivo = true, dicas = 0, voltas = 0, geracao = 0, ver = null;
  const analista = new Analista();
  const ir = k => { const n = hist.length - 1, i = ver ?? n, x = Math.min(n, Math.max(0, { ini: 0, ant: i - 1, prox: i + 1, fim: n }[k] ?? k)); ver = x === n ? null : x; desenhar(); };
  const mesa = new Mesa(el, { orient: voce, motor: false, aoJogar: jogar, navegar: k => ir(k), tabuleiroPrimeiro: true });
  const nivel = () => NIVEIS[Math.min(NIVEIS.length - 1, Math.max(0, prefs.nivel ?? 3))];

  const nomeInicio = nomeAtual([new Chess().fen(), ...(() => { const j = new Chess(); return inicio.map(m => (j.move(m.san), j.fen())); })()]);
  mesa.roteiro.innerHTML = `<h2>Jogar contra o computador</h2>
    <p class="ficha">${inicio.length ? `Começando depois de ${numero(inicio.length - 1)} ${lance(inicio.at(-1).san)}${nomeInicio ? `<br><small>${esc(nomeInicio[1])}</small>` : ''}` : 'Da posição inicial'}</p>
    <form class="config"><label>Você joga com <select name="voce"><option value="w">Brancas</option><option value="b">Negras</option><option value="s">Sortear</option></select></label>
      <label>Força do computador <select name="nivel">${NIVEIS.map((n, k) => `<option value="${k}">${k + 1}. ${n.nome}</option>`).join('')}</select></label>
      <label class="chave"><input type="checkbox" name="livro" ${prefs.livro !== false ? 'checked' : ''}> Variar as aberturas, com lances do livro</label></form>
    <div class="acoes coluna"><button class="bt" data-reiniciar>${inicio.length ? 'Recomeçar daqui' : 'Nova partida'}</button>${inicio.length ? '<a class="bt" href="#/jogar/inicio">Partida desde o início</a>' : ''}</div>`;
  const f = mesa.roteiro.querySelector('form'); f.onsubmit = e => e.preventDefault();
  f.voce.value = voce; f.nivel.value = String(NIVEIS.indexOf(nivel()));
  f.voce.onchange = () => {
    const nova = f.voce.value === 's' ? 'wb'[Math.floor(Math.random() * 2)] : f.voce.value; f.voce.value = voce;
    if (nova === voce) return reiniciar();
    salvarPref('jogo', null); const destino = `#/jogar/${caminho}/${nova}`;
    if (location.hash === destino) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = destino;
  };
  f.nivel.onchange = () => { salvarPref('nivel', +f.nivel.value); desenhar(); };
  f.livro.onchange = () => salvarPref('livro', f.livro.checked);

  // retomar: partida guardada para continuar. abrindo: a tela acabou de abrir; a guardada só some quando você jogar outra.
  function reiniciar(retomar, abrindo) {
    jogo = new Chess(); hist = [{ fen: jogo.fen() }];
    for (const m of inicio) aplicar(m);
    dicas = voltas = 0; pensando = false; ver = null; geracao++;
    if (retomar) { try { retomar.u.split('-').forEach(u => aplicar(deUci(u))); dicas = retomar.d || 0; voltas = retomar.t || 0; } catch { /* partida guardada inválida: segue até onde deu */ } }
    else if (!abrindo) salvarPref('jogo', null);
    desenhar(retomar ? 'Partida retomada de onde você parou.' : ''); vez(true);
  }
  const ultimo = () => hist.at(-1), novos = () => hist.slice(1 + inicio.length).map(x => x.uci);
  const guardar = () => salvarPref('jogo', novos().length && !fimDeJogo() ? { c: caminho, v: voce, u: novos().join('-'), d: dicas, t: voltas } : null);

  function fimDeJogo() {
    if (!jogo.isGameOver()) return null;
    if (jogo.isCheckmate()) return jogo.turn() === voce ? { titulo: 'Xeque-mate: o computador venceu', classe: 'erro' } : { titulo: 'Xeque-mate: você venceu!', classe: 'certo' };
    const motivo = jogo.isStalemate() ? 'afogamento' : jogo.isInsufficientMaterial() ? 'material insuficiente' : jogo.isThreefoldRepetition() ? 'repetição tripla' : 'regra dos 50 lances';
    return { titulo: `Empate por ${motivo}`, classe: '' };
  }
  // Vantagem de material, em pontos, do ponto de vista de quem joga.
  function material(fen) {
    const v = { p: 1, n: 3, b: 3, r: 5, q: 9 }; let s = 0;
    for (const c of fen.split(' ')[0]) { const x = v[c.toLowerCase()]; if (x) s += c < 'a' ? x : -x; }
    s *= voce === 'w' ? 1 : -1; return s ? `Material: ${s > 0 ? 'você tem' : 'o computador tem'} ${Math.abs(s)} ${Math.abs(s) === 1 ? 'ponto' : 'pontos'} a mais.` : 'Material igual.';
  }

  function desenhar(recado = '') {
    const k = ver ?? hist.length - 1, u = hist[k], fim = fimDeJogo(), sua = jogo.turn() === voce, vendo = ver !== null;
    mesa.mostrar(u.fen, { de: u.de, para: u.para });
    mesa.tab.livre = !fim && sua && !pensando && !vendo;
    const titulo = vendo ? `Revendo ${k ? `${numero(k - 1)} ${lance(u.san)}` : 'o início'}` : fim ? fim.titulo : pensando ? 'O computador está pensando…' : sua ? `Sua vez, de ${cor(voce)}` : 'Vez do computador';
    const jogados = novos().length, ab = nomeAtual(hist.slice(0, 41).map(x => x.fen));
    const corpo = vendo ? 'A partida continua na posição atual.'
      : fim ? `A partida terminou depois de ${jogados} ${jogados === 1 ? 'lance' : 'lances'} a partir da posição escolhida${dicas || voltas ? ` (${dicas} ${dicas === 1 ? 'dica' : 'dicas'}, ${voltas} ${voltas === 1 ? 'lance voltado' : 'lances voltados'})` : ''}. A revisão mostra a sua precisão e onde a partida mudou de rumo.`
        : recado || (u.san ? `Último lance: ${numero(hist.length - 2)} ${lance(u.san)}${jogo.inCheck() ? ', com xeque' : ''}. ${material(u.fen)}` : 'Jogue o primeiro lance no tabuleiro.');
    const ucisTodos = hist.slice(1).map(x => x.uci).join('-');
    const revisao = `#/revisao/jogo/${voce}${NIVEIS.indexOf(nivel())}.${ucisTodos}`;
    const botoes = vendo ? '<button class="bt forte" data-atual>Voltar à partida</button>'
      : fim ? `<a class="bt forte" href="${revisao}">Revisar a partida</a><button class="bt" data-reiniciar>Jogar de novo daqui</button><a class="bt" href="#/jogar/${caminho}/${voce === 'w' ? 'b' : 'w'}">Jogar com as ${cor(voce === 'w' ? 'b' : 'w')}</a>`
        : `<button class="bt" data-dica ${sua && !pensando ? '' : 'disabled'}>Dica</button><button class="bt" data-voltar ${jogados && !pensando ? '' : 'disabled'}>Voltar lance</button>`;
    mesa.painel.innerHTML = `<div class="treino ${vendo ? '' : fim?.classe || ''}"><div class="fala" aria-live="polite"><p class="lance">${titulo}</p><p class="nota">${corpo}</p>${ab ? `<p class="fraco">${esc(ab[1])}. Nível ${NIVEIS.indexOf(nivel()) + 1}, ${nivel().nome.toLowerCase()}.</p>` : ''}</div>
      <div class="acoes">${botoes}</div>
      ${hist.length > 1 ? planilha(hist.slice(1).map(x => x.san), k) : ''}
      <div class="acoes">${!fim && jogados >= 10 ? `<a class="bt" href="${revisao}">Parar aqui e revisar</a>` : ''}<a class="bt" href="#/explorar/${ucisTodos}">Analisar no laboratório</a></div></div>`;
    centrar(mesa.painel);
  }

  async function vez(mesmoRecado) {
    if (!vivo || fimDeJogo() || jogo.turn() === voce) { if (!mesmoRecado) desenhar(); return; }
    pensando = true; desenhar();
    const n = nivel(), fen = ultimo().fen, t0 = Date.now(), g = geracao;
    const livro = prefs.livro !== false && doLivro(fen);
    const r = livro ? { melhor: livro } : await analista.avaliar(fen, n.prof, n.forca).catch(() => null);
    await new Promise(ok => setTimeout(ok, Math.max(0, 450 - (Date.now() - t0))));
    if (!vivo || g !== geracao || ultimo().fen !== fen) return;
    pensando = false;
    if (!r?.melhor) return desenhar('O computador não conseguiu responder. Recomece a partida.');
    aplicar(deUci(r.melhor)); guardar(); desenhar(); vez();
  }

  function aplicar(m) {
    const r = jogo.move(m.san || m); hist.push({ fen: jogo.fen(), san: r.san, uci: r.lan, de: r.from, para: r.to });
  }

  function jogar(m) {
    if (pensando || ver !== null || fimDeJogo() || jogo.turn() !== voce) return;
    try { aplicar(m); } catch { return; }
    guardar(); desenhar(); vez();
  }

  async function dica() {
    if (pensando || ver !== null || fimDeJogo() || jogo.turn() !== voce) return;
    const fen = ultimo().fen, g = geracao; mesa.tab.livre = false; pensando = true; desenhar('Procurando o melhor lance…');
    const r = await analista.avaliar(fen, 14, 20).catch(() => null);
    if (!vivo || g !== geracao) return;
    pensando = false; ver = null; dicas++; guardar(); desenhar(r?.melhor ? 'A seta mostra o lance que o Stockfish prefere aqui.' : 'Não foi possível calcular a dica agora.');
    if (r?.melhor) mesa.tab.apontar([[r.melhor.slice(0, 2), r.melhor.slice(2, 4), 'motor']]);
  }

  function voltar() {
    if (pensando) return;
    // Volta até a última vez em que era a sua vez, sem passar da posição escolhida.
    let tirou = 0;
    while (hist.length - 1 > inicio.length && (tirou === 0 || jogo.turn() !== voce)) { jogo.undo(); hist.pop(); tirou++; }
    if (tirou) voltas++;
    ver = null; guardar(); desenhar(); vez();
  }

  mesa.roteiro.onclick = e => { if (e.target.closest('[data-reiniciar]')) reiniciar(); };
  mesa.painel.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.i) ir(+b.dataset.i);
    else if ('atual' in b.dataset) ir('fim');
    else if ('voltar' in b.dataset) voltar();
    else if ('dica' in b.dataset) dica();
    else if ('reiniciar' in b.dataset) reiniciar();
  };
  reiniciar(guardada?.u && guardada.c === caminho && guardada.v === voce ? guardada : null, true);
  return () => { vivo = false; analista.fechar(); mesa.fechar(); };
}

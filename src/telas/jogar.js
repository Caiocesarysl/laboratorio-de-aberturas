// Jogar contra o computador a partir de qualquer posição (dada pelos lances desde o início, em UCI).
import { Chess } from 'chess.js';
import { Mesa, planilha, centrar } from './mesa.js';
import { lance, numero } from '../notacao.js';
import { nomeAtual } from '../livro.js';
import { Analista } from '../analista.js';
import { prefs, salvarPref } from '../progresso.js';

// Níveis: Skill Level do Stockfish e profundidade máxima da busca.
const NIVEIS = [
  { nome: 'Iniciante', forca: 0, prof: 1 }, { nome: 'Casual', forca: 3, prof: 2 }, { nome: 'Intermediário', forca: 6, prof: 4 },
  { nome: 'Clube', forca: 9, prof: 6 }, { nome: 'Forte', forca: 12, prof: 8 }, { nome: 'Muito forte', forca: 15, prof: 10 },
  { nome: 'Mestre', forca: 18, prof: 13 }, { nome: 'Máximo', forca: 20, prof: 18 },
];
const deUci = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
const cor = l => l === 'w' ? 'Brancas' : 'Negras';

export function telaJogar(el, caminho = 'inicio', escolhida) {
  const ucis = caminho && caminho !== 'inicio' ? caminho.split('-').filter(Boolean) : [];
  // Posição de partida: aplica os lances; um lance inválido corta o caminho ali.
  const base = new Chess(), inicio = [];
  for (const u of ucis) { try { inicio.push(base.move(deUci(u))); } catch { break; } }
  const voce = ['w', 'b'].includes(escolhida) ? escolhida : base.turn();
  // geracao muda a cada recomeço: respostas do motor de uma partida anterior são descartadas.
  let jogo, hist, pensando = false, vivo = true, dicas = 0, voltas = 0, geracao = 0;
  const analista = new Analista();
  const mesa = new Mesa(el, { orient: voce, motor: false, aoJogar: jogar });
  const nivel = () => NIVEIS[Math.min(NIVEIS.length - 1, Math.max(0, prefs.nivel ?? 3))];

  const nomeInicio = nomeAtual([new Chess().fen(), ...(() => { const j = new Chess(); return inicio.map(m => (j.move(m.san), j.fen())); })()]);
  mesa.roteiro.innerHTML = `<h2>Jogar contra o computador</h2>
    <p class="ficha">${inicio.length ? `Começando depois de ${numero(inicio.length - 1)} ${lance(inicio.at(-1).san)}${nomeInicio ? `<br><small>${nomeInicio[1]}</small>` : ''}` : 'Da posição inicial'}</p>
    <form class="config"><label>Você joga com <select name="voce"><option value="w">Brancas</option><option value="b">Negras</option></select></label>
      <label>Força do computador <select name="nivel">${NIVEIS.map((n, k) => `<option value="${k}">${k + 1}. ${n.nome}</option>`).join('')}</select></label></form>
    <div class="acoes coluna"><button class="bt" data-voltar>Voltar lance</button><button class="bt" data-dica>Dica</button><button class="bt" data-reiniciar>Recomeçar daqui</button></div>`;
  const f = mesa.roteiro.querySelector('form');
  f.voce.value = voce; f.nivel.value = String(NIVEIS.indexOf(nivel()));
  f.voce.onchange = () => { location.hash = `#/jogar/${caminho || 'inicio'}/${f.voce.value}`; };
  f.nivel.onchange = () => { salvarPref('nivel', +f.nivel.value); desenhar(); };

  function reiniciar() {
    jogo = new Chess(); hist = [{ fen: jogo.fen() }];
    for (const m of inicio) { const r = jogo.move(m.san); hist.push({ fen: jogo.fen(), san: r.san, uci: r.lan, de: r.from, para: r.to }); }
    dicas = voltas = 0; pensando = false; geracao++; desenhar(); vez();
  }
  const ultimo = () => hist.at(-1);

  function fimDeJogo() {
    if (!jogo.isGameOver()) return null;
    if (jogo.isCheckmate()) return jogo.turn() === voce ? { titulo: 'Xeque-mate: o computador venceu', classe: 'erro' } : { titulo: 'Xeque-mate: você venceu!', classe: 'certo' };
    const motivo = jogo.isStalemate() ? 'afogamento' : jogo.isInsufficientMaterial() ? 'material insuficiente' : jogo.isThreefoldRepetition() ? 'repetição tripla' : 'regra dos 50 lances';
    return { titulo: `Empate por ${motivo}`, classe: '' };
  }

  function desenhar(recado = '') {
    const u = ultimo(), fim = fimDeJogo(), sua = jogo.turn() === voce;
    mesa.mostrar(u.fen, { de: u.de, para: u.para });
    mesa.tab.livre = !fim && sua && !pensando;
    const titulo = fim ? fim.titulo : pensando ? 'O computador está pensando…' : sua ? `Sua vez, de ${cor(voce)}` : 'Vez do computador';
    const jogados = hist.length - 1 - inicio.length;
    const corpo = fim ? `A partida terminou depois de ${jogados} ${jogados === 1 ? 'lance' : 'lances'} a partir da posição escolhida${dicas || voltas ? ` (${dicas} ${dicas === 1 ? 'dica' : 'dicas'}, ${voltas} ${voltas === 1 ? 'lance voltado' : 'lances voltados'})` : ''}. Veja no laboratório onde a partida mudou de rumo.`
      : recado || (u.san ? `Último lance: ${numero(hist.length - 2)} ${lance(u.san)}${jogo.inCheck() ? ', com xeque' : ''}. Nível ${NIVEIS.indexOf(nivel()) + 1} (${nivel().nome}).` : `Nível ${NIVEIS.indexOf(nivel()) + 1} (${nivel().nome}).`);
    const ucisTodos = hist.slice(1).map(x => x.uci).join('-');
    mesa.painel.innerHTML = `<div class="treino ${fim?.classe || ''}"><div class="fala" aria-live="polite"><p class="lance">${titulo}</p><p class="nota">${corpo}</p></div>
      ${hist.length > 1 ? planilha(hist.slice(1).map(x => x.san), hist.length - 1) : ''}
      <div class="acoes">${fim ? `<button class="bt forte" data-reiniciar>Jogar de novo daqui</button><a class="bt" href="#/jogar/${caminho || 'inicio'}/${voce === 'w' ? 'b' : 'w'}">Jogar com as ${cor(voce === 'w' ? 'b' : 'w')}</a>` : ''}
        <a class="bt" href="#/explorar/${ucisTodos}">Analisar no laboratório</a></div></div>`;
    centrar(mesa.painel);
  }

  async function vez() {
    if (!vivo || fimDeJogo() || jogo.turn() === voce) return desenhar();
    pensando = true; desenhar();
    const n = nivel(), fen = ultimo().fen, t0 = Date.now(), g = geracao;
    const r = await analista.avaliar(fen, n.prof, n.forca).catch(() => null);
    await new Promise(ok => setTimeout(ok, Math.max(0, 450 - (Date.now() - t0))));
    if (!vivo || g !== geracao || ultimo().fen !== fen) return;
    pensando = false;
    if (!r?.melhor) return desenhar('O computador não conseguiu responder. Recomece a partida.');
    aplicar(deUci(r.melhor)); desenhar(); vez();
  }

  function aplicar(m) {
    const r = jogo.move(m); hist.push({ fen: jogo.fen(), san: r.san, uci: r.lan, de: r.from, para: r.to });
  }

  function jogar(m) {
    if (pensando || fimDeJogo() || jogo.turn() !== voce) return;
    try { aplicar(m); } catch { return; }
    desenhar(); vez();
  }

  async function dica() {
    if (pensando || fimDeJogo() || jogo.turn() !== voce) return;
    const fen = ultimo().fen, g = geracao; mesa.tab.livre = false; pensando = true; desenhar('Procurando o melhor lance…');
    const r = await analista.avaliar(fen, 14, 20).catch(() => null);
    if (!vivo || g !== geracao) return;
    pensando = false; dicas++; desenhar(r?.melhor ? 'A seta mostra o lance que o Stockfish prefere aqui.' : 'Não foi possível calcular a dica agora.');
    if (r?.melhor) mesa.tab.apontar([[r.melhor.slice(0, 2), r.melhor.slice(2, 4), 'motor']]);
  }

  function voltar() {
    if (pensando) return;
    // Volta até a última vez em que era a sua vez, sem passar da posição escolhida.
    let tirou = 0;
    while (hist.length - 1 > inicio.length && (tirou === 0 || jogo.turn() !== voce)) { jogo.undo(); hist.pop(); tirou++; }
    if (tirou) voltas++;
    desenhar(); vez();
  }

  mesa.roteiro.onclick = e => {
    if (e.target.closest('[data-voltar]')) voltar();
    else if (e.target.closest('[data-dica]')) dica();
    else if (e.target.closest('[data-reiniciar]')) reiniciar();
  };
  mesa.painel.onclick = e => { if (e.target.closest('[data-reiniciar]')) reiniciar(); };
  reiniciar();
  return () => { vivo = false; analista.fechar(); mesa.fechar(); };
}

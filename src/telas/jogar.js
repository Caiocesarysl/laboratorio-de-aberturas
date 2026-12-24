// Jogar contra o computador a partir de qualquer posição (dada pelos lances desde o início, em UCI).
import { Chess } from 'chess.js';
import { Mesa, planilha, centrar } from './mesa.js';
import { lance, numero, esc, texto } from '../notacao.js';
import { nomeAtual, consultar, variantes, mapaDoLivro } from '../livro.js';
import { falta, rumo, sortear } from '../alvos.mjs';
import { hashPos } from '../hash.mjs';
import { NIVEIS, escolher, linhasDe } from '../niveis.mjs';
import { Analista } from '../analista.js';
import { tocar } from '../som.js';
import { prefs, salvarPref } from '../progresso.js';
import { carregar, lancesContra } from '../meujogo.js';

const FIRME = 5; // nível mínimo durante a abertura treinada
const deUci = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
const cor = l => l === 'w' ? 'Brancas' : 'Negras';

// Relógio: minutos para cada lado e segundos somados a cada lance.
const RITMOS = [['', 'Sem relógio'], ['3+2', '3 minutos, mais 2 s por lance'], ['5+0', '5 minutos'], ['10+0', '10 minutos'], ['15+10', '15 minutos, mais 10 s por lance'], ['30+0', '30 minutos']];
const mostrarTempo = ms => { const s = Math.max(0, ms) / 1000; return s < 10 ? s.toFixed(1).replace('.', ',') : `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`; };
// Como o computador abre a partida: com lances do livro, com os que jogam contra você no Meu Jogo ou só com o motor.
const abertura = () => prefs.abre || (prefs.livro === false ? 'motor' : 'livro');

// Lance de livro: sorteia entre as continuações com nome, dando mais peso às que têm mais variantes.
// Ficam de fora as raridades (menos de 8% da continuação principal).
function doLivro(fen) {
  const ls = consultar(fen)?.lances || []; if (!ls.length) return null;
  const { san } = sortear(ls.filter(x => x.n >= ls[0].n * .08));
  try { return new Chess(fen).move(san).lan; } catch { return null; }
}

// Treino de uma abertura: { a: abertura, alvos: variantes marcadas (ou a própria abertura), s: a sorteada, livre: você saiu do caminho e seguiu }.
function montarTreino(x) {
  const a = variantes.find(v => v.id === x?.a); if (!a) return null;
  const vs = a.vs.filter(v => x.v?.includes(v.nome)), alvos = vs.length ? vs : [a];
  return { a, alvos, s: alvos[x.s] ? x.s : Math.floor(Math.random() * alvos.length), livre: !!x.l };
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
  // tempo: milissegundos de cada lado; correndo: de quem é o relógio que anda, desde quando; estourou: quem ficou sem tempo.
  const minhas = carregar();
  let ritmo = '', tempo, correndo = null, desde = 0, estourou = null, batida;
  // treino: a abertura escolhida; desvio: os lances que manteriam o caminho, quando você acabou de sair dele.
  let treino = null, desvio = null;
  let jogo, hist, pensando = false, vivo = true, dicas = 0, voltas = 0, geracao = 0, ver = null;
  const analista = new Analista();
  const ir = k => { const n = hist.length - 1, i = ver ?? n, x = Math.min(n, Math.max(0, { ini: 0, ant: i - 1, prox: i + 1, fim: n }[k] ?? k)); ver = x === n ? null : x; desenhar(); };
  const mesa = new Mesa(el, { orient: voce, motor: false, aoJogar: jogar, navegar: k => ir(k), tabuleiroPrimeiro: true });
  const nivel = () => NIVEIS[Math.min(NIVEIS.length - 1, Math.max(0, prefs.nivel ?? 3))];

  const nomeInicio = nomeAtual([new Chess().fen(), ...(() => { const j = new Chess(); return inicio.map(m => (j.move(m.san), j.fen())); })()]);
  mesa.roteiro.innerHTML = `<h2>Jogar contra o computador</h2>
    <p class="ficha">${inicio.length ? `Começando depois de ${numero(inicio.length - 1)} ${lance(inicio.at(-1).san)}${nomeInicio ? `<br><small>${esc(nomeInicio[1])}</small>` : ''}` : 'Da posição inicial'}</p>
    <form class="config"><label>Você joga com <select name="voce"><option value="w">Brancas</option><option value="b">Negras</option><option value="s">Sortear</option></select></label>
      ${inicio.length ? '' : `<label>Abertura para treinar <select name="treino"><option value="">Geral, qualquer abertura</option>${[...new Set(variantes.map(a => a.grupo))].map(g => `<optgroup label="${g}">${variantes.filter(a => a.grupo === g).map(a => `<option value="${a.id}">${esc(a.nome)}</option>`).join('')}</optgroup>`).join('')}</select></label>
      <fieldset class="variantes" hidden></fieldset>`}
      <label>Força do computador <select name="nivel">${NIVEIS.map((n, k) => `<option value="${k}">${k + 1}. ${n.nome}</option>`).join('')}</select><small data-nivel></small></label>
      <label>Lances de abertura do computador <select name="abre"><option value="livro">Variadas, do livro</option><option value="adv" ${minhas ? '' : 'disabled'}>As dos meus adversários</option><option value="motor">Só o motor</option></select></label>
      <label>Relógio <select name="relogio">${RITMOS.map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label></form>
    ${minhas ? '' : '<p class="fraco dica-adv">Para treinar contra o que jogam contra você, importe suas partidas no <a href="#/meu-jogo">Meu Jogo</a>.</p>'}
    <div class="acoes coluna"><button class="bt" data-reiniciar>${inicio.length ? 'Recomeçar daqui' : 'Nova partida'}</button>${inicio.length ? '<a class="bt" href="#/jogar/inicio">Partida desde o início</a>' : ''}</div>`;
  const f = mesa.roteiro.querySelector('form'); f.onsubmit = e => e.preventDefault();
  f.voce.value = voce; f.nivel.value = String(NIVEIS.indexOf(nivel()));
  f.voce.onchange = () => {
    const nova = f.voce.value === 's' ? 'wb'[Math.floor(Math.random() * 2)] : f.voce.value; f.voce.value = voce;
    if (nova === voce) return reiniciar();
    salvarPref('jogo', null); const destino = `#/jogar/${caminho}/${nova}`;
    if (location.hash === destino) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = destino;
  };
  const pintarNivel = () => { f.querySelector('[data-nivel]').textContent = nivel().txt; };
  f.nivel.onchange = () => { salvarPref('nivel', +f.nivel.value); pintarNivel(); desenhar(); }; pintarNivel();
  // ---------- Escolha da abertura ----------
  const caixa = f.querySelector('.variantes');
  function pintarVariantes() {
    const a = variantes.find(x => x.id === prefs.treino?.a), marcadas = prefs.treino?.v || []; caixa.hidden = !a; if (!a) { caixa.innerHTML = ''; return; }
    const ultimoLance = v => `${(v.sans.length % 2 ? 'w' : 'b') === voce ? 'você joga' : 'o computador joga'} ${numero(v.sans.length - 1)}${lance(v.sans.at(-1))}`;
    caixa.innerHTML = `<legend>Variantes</legend><div class="lista" tabindex="-1"><label class="chave"><input type="checkbox" value="" ${marcadas.length ? '' : 'checked'}><span>Qualquer uma</span></label>
      ${a.vs.map(v => `<label class="chave"><input type="checkbox" value="${esc(v.nome)}" ${marcadas.includes(v.nome) ? 'checked' : ''}><span>${texto(v.nome)}<small>${ultimoLance(v)}</small></span></label>`).join('')}</div>
      <p class="fraco">Marque uma para treinar só ela, ou várias para o computador sortear sem avisar. Até o 8º lance ele joga a abertura com firmeza; depois, no nível escolhido.</p>`;
  }
  // A escolha vale já, se você ainda não jogou; no meio de uma partida, fica para a próxima.
  function mudarTreino(x) {
    salvarPref('treino', x);
    if (novos().some((_, k) => (k % 2 === 0) === (voce === 'w'))) desenhar('A nova escolha de abertura vale a partir da próxima partida.'); else reiniciar();
  }
  if (caixa) {
    f.treino.value = variantes.some(a => a.id === prefs.treino?.a) ? prefs.treino.a : ''; pintarVariantes();
    f.treino.onchange = () => { const x = f.treino.value ? { a: f.treino.value, v: [] } : null; salvarPref('treino', x); pintarVariantes(); mudarTreino(x); };
    caixa.onchange = e => {
      const todas = [...caixa.querySelectorAll('input')], geral = todas[0];
      if (e.target === geral) todas.forEach(c => { c.checked = c === geral; }); else geral.checked = !todas.some(c => c !== geral && c.checked);
      mudarTreino({ a: prefs.treino.a, v: todas.filter(c => c !== geral && c.checked).map(c => c.value) });
    };
  }
  const chegou = () => { const hs = caminhoDe(); return treino.alvos.some(v => falta(mapaDoLivro(), v, hs) === 0); };
  // Na vez do computador, antes de a variante aparecer: devolve o lance que leva até ela, ou { fora } com os que você deveria ter jogado.
  function conduzir() {
    if (!treino || treino.livre || chegou()) return null;
    const mapa = mapaDoLivro(), hs = caminhoDe(), possiveis = v => falta(mapa, v, hs) !== null;
    if (!possiveis(treino.alvos[treino.s])) {
      const vivas = treino.alvos.map((v, i) => i).filter(i => possiveis(treino.alvos[i]));
      if (!vivas.length) return { fora: hs.length < 2 ? [] : [...new Set(treino.alvos.filter(v => falta(mapa, v, hs.slice(0, -1)) !== null).map(v => rumo(mapa, v, hs.at(-2))[0]?.uci).filter(Boolean))].slice(0, 3) };
      treino.s = vivas[Math.floor(Math.random() * vivas.length)];
    }
    const l = rumo(mapa, treino.alvos[treino.s], hs.at(-1)); return l.length ? { uci: sortear(l).uci } : { fora: [] };
  }
  f.abre.value = abertura() === 'adv' && !minhas ? 'livro' : abertura(); f.abre.onchange = () => { salvarPref('abre', f.abre.value); desenhar(); };
  f.relogio.onchange = () => { salvarPref('relogio', f.relogio.value); reiniciar(); };

  // ---------- Relógio ----------
  const visor = document.createElement('div'); visor.className = 'relogios'; mesa.jogo.before(visor);
  const outro = l => l === 'w' ? 'b' : 'w', resta = l => tempo[l] - (correndo === l ? Date.now() - desde : 0);
  function pararRelogio() { if (!correndo) return; tempo[correndo] = Math.max(0, resta(correndo)); correndo = null; }
  // Depois de cada lance: para o relógio de quem jogou, soma o acréscimo e solta o do outro lado.
  function bater(quem) {
    if (!ritmo) return; pararRelogio(); tempo[quem] += (+ritmo.split('+')[1]) * 1000;
    if (!fimDeJogo()) { correndo = outro(quem); desde = Date.now(); } pintarRelogio();
  }
  function pintarRelogio() {
    visor.hidden = !ritmo; mesa.moldura.classList.toggle('com-relogio', !!ritmo); if (!ritmo) return;
    if (visor.children.length !== 2) visor.innerHTML = '<span><small>Computador</small><b></b></span><span><small>Você</small><b role="timer"></b></span>';
    [outro(voce), voce].forEach((l, i) => { const x = visor.children[i], t = mostrarTempo(resta(l)); if (x.lastChild.textContent !== t) x.lastChild.textContent = t; x.className = `${correndo === l ? 'anda' : ''} ${resta(l) < 20000 ? 'pouco' : ''}`; });
  }
  batida = setInterval(() => {
    if (!correndo) return; pintarRelogio();
    if (resta(correndo) <= 0) { estourou = correndo; pararRelogio(); pensando = false; ver = null; geracao++; guardar(); tocar('fim'); desenhar(); }
  }, 100);

  // retomar: partida guardada para continuar. abrindo: a tela acabou de abrir; a guardada só some quando você jogar outra.
  function reiniciar(retomar, abrindo) {
    jogo = new Chess(); hist = [{ fen: jogo.fen() }];
    for (const m of inicio) aplicar(m);
    dicas = voltas = 0; pensando = false; ver = null; desvio = null; geracao++;
    treino = inicio.length ? null : montarTreino(retomar ? retomar.x : prefs.treino);
    ritmo = retomar ? retomar.r?.c || '' : prefs.relogio || ''; if (!RITMOS.some(([k]) => k === ritmo)) ritmo = '';
    correndo = estourou = null; tempo = retomar?.r ? { w: retomar.r.w, b: retomar.r.b } : { w: parseInt(ritmo) * 6e4, b: parseInt(ritmo) * 6e4 }; f.relogio.value = ritmo;
    if (retomar) { try { retomar.u.split('-').forEach(u => aplicar(deUci(u))); dicas = retomar.d || 0; voltas = retomar.t || 0; } catch { /* partida guardada inválida: segue até onde deu */ } }
    else if (!abrindo) salvarPref('jogo', null);
    pintarRelogio(); desenhar(retomar ? `Partida retomada de onde você parou.${ritmo ? ' O relógio volta a andar depois do seu próximo lance.' : ''}` : ''); vez(true);
  }
  const caminhoDe = () => hist.map(x => x.h ||= hashPos(x.fen)); // identificadores das posições da partida
  const ultimo = () => hist.at(-1), novos = () => hist.slice(1 + inicio.length).map(x => x.uci);
  const guardar = () => salvarPref('jogo', novos().length && !fimDeJogo() ? { c: caminho, v: voce, u: novos().join('-'), d: dicas, t: voltas, ...(treino && { x: { a: treino.a.id, v: treino.alvos[0] === treino.a ? [] : treino.alvos.map(v => v.nome), s: treino.s, l: treino.livre } }), ...(ritmo && { r: { c: ritmo, w: resta('w'), b: resta('b') } }) } : null);

  const temMate = l => { const s = [...jogo.fen().split(' ')[0]].filter(c => /[a-z]/i.test(c) && (l === 'w') === (c < 'a')).map(c => c.toLowerCase()).filter(c => c !== 'k'); return s.length > 1 || 'qrp'.includes(s[0] || '-'); };
  function fimDeJogo() {
    if (estourou) return !temMate(outro(estourou)) ? { titulo: 'Empate: o tempo acabou, mas falta material para o mate', classe: '' }
      : estourou === voce ? { titulo: 'Seu tempo acabou: o computador venceu', classe: 'erro' } : { titulo: 'O tempo do computador acabou: você venceu!', classe: 'certo' };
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
    const titulo = vendo ? `Revendo ${k ? `${numero(k - 1)} ${lance(u.san)}` : 'o início'}` : fim ? fim.titulo : desvio ? 'Você saiu do caminho' : pensando ? 'O computador está pensando…' : sua ? `Sua vez, de ${cor(voce)}` : 'Vez do computador';
    const jogados = novos().length, ab = nomeAtual(hist.slice(0, 41).map(x => x.fen));
    const corpo = vendo ? 'A partida continua na posição atual.'
      : desvio ? textoDesvio()
      : fim ? `A partida terminou depois de ${jogados} ${jogados === 1 ? 'lance' : 'lances'} a partir da posição escolhida${dicas || voltas ? ` (${dicas} ${dicas === 1 ? 'dica' : 'dicas'}, ${voltas} ${voltas === 1 ? 'lance voltado' : 'lances voltados'})` : ''}. A revisão mostra a sua precisão e onde a partida mudou de rumo.`
        : recado || (u.san ? `Último lance: ${numero(hist.length - 2)} ${lance(u.san)}${jogo.inCheck() ? ', com xeque' : ''}. ${u.adv ? `Seus adversários jogaram isso em ${u.adv.n} ${u.adv.n === 1 ? 'partida sua' : 'partidas suas'}, e você fez ${u.adv.placar.pct}% dos pontos.` : material(u.fen)}` : 'Jogue o primeiro lance no tabuleiro.');
    const ucisTodos = hist.slice(1).map(x => x.uci).join('-');
    const revisao = `#/revisao/jogo/${voce}${NIVEIS.indexOf(nivel())}.${ucisTodos}`;
    const botoes = vendo ? '<button class="bt forte" data-atual>Voltar à partida</button>'
      : fim ? `<a class="bt forte" href="${revisao}">Revisar a partida</a><button class="bt" data-reiniciar>Jogar de novo daqui</button><a class="bt" href="#/jogar/${caminho}/${voce === 'w' ? 'b' : 'w'}">Jogar com as ${cor(voce === 'w' ? 'b' : 'w')}</a>`
        : desvio ? '<button class="bt forte" data-corrigir>Voltar o lance</button><button class="bt" data-seguir>Seguir mesmo assim</button>'
        : `<button class="bt" data-dica ${sua && !pensando ? '' : 'disabled'}>Dica</button><button class="bt" data-voltar ${jogados && !pensando ? '' : 'disabled'}>Voltar lance</button>`;
    mesa.painel.innerHTML = `<div class="treino ${vendo ? '' : fim?.classe || ''}"><div class="fala" aria-live="polite"><p class="lance">${titulo}</p><p class="nota">${corpo}</p>${ab ? `<p class="fraco">${esc(ab[1])}. Nível ${NIVEIS.indexOf(nivel()) + 1}, ${nivel().nome.toLowerCase()}.</p>` : ''}${treino && !fim ? `<p class="fraco">${rotuloTreino()}</p>` : ''}</div>
      <div class="acoes">${botoes}</div>
      ${hist.length > 1 ? planilha(hist.slice(1).map(x => x.san), k) : ''}
      <div class="acoes">${!fim && jogados >= 10 ? `<a class="bt" href="${revisao}">Parar aqui e revisar</a>` : ''}<a class="bt" href="#/explorar/${ucisTodos}">Analisar no laboratório</a></div></div>`;
    centrar(mesa.painel);
  }

  function textoDesvio() {
    const sans = desvio.map(u => lance(new Chess(hist.at(-2).fen).move(deUci(u)).san)), alvo = treino.alvos.length === 1 && treino.alvos[0] !== treino.a ? `${esc(treino.a.nome)}, ${texto(treino.alvos[0].nome)}` : esc(treino.a.nome);
    return `Com ${numero(hist.length - 2)}${ultimo().san ? lance(ultimo().san) : ''}, a partida não chega mais ao treino escolhido (${alvo}).${sans.length ? ` O caminho pedia <b>${sans.join('</b> ou <b>')}</b>.` : ''}`;
  }
  function rotuloTreino() {
    const v = treino.alvos.length > 1 ? 'variante surpresa' : treino.alvos[0] === treino.a ? 'qualquer variante' : texto(treino.alvos[0].nome);
    return `Treino: ${esc(treino.a.nome)}, ${v}. ${treino.livre ? 'Você saiu do caminho e seguiu a partida.' : desvio ? '' : chegou() ? 'Já está no tabuleiro.' : 'A caminho.'}`;
  }
  async function vez(mesmoRecado) {
    if (!vivo || fimDeJogo() || jogo.turn() === voce) { if (!mesmoRecado) desenhar(); return; }
    const guia = conduzir();
    if (guia?.fora) { desvio = guia.fora; pararRelogio(); pintarRelogio(); guardar(); return desenhar(); }
    pensando = true; desenhar();
    // No treino de uma abertura, os níveis mais baixos só começam a errar depois do 8º lance: antes disso, o livro pode
    // acabar cedo e os enganos desmontariam a posição que você quer treinar.
    const firme = treino && !treino.livre && hist.length <= 16, n = firme ? NIVEIS[Math.max(NIVEIS.indexOf(nivel()), FIRME)] : nivel(), fen = ultimo().fen, t0 = Date.now(), g = geracao;
    // Os adversários do Meu Jogo têm preferência; fora do que eles já jogaram, seguem os lances do livro e depois o motor.
    const adv = !guia && abertura() === 'adv' && minhas ? doAdversario() : null, livro = guia?.uci || adv?.lan || abertura() !== 'motor' && doLivro(fen);
    const r = livro ? { melhor: livro } : await analista.avaliar(fen, n.prof, linhasDe(n)).catch(() => null);
    if (r && !livro && n.erro !== undefined) r.melhor = escolher(fen, r.lances, n, { destino: ultimo().para, vistas: new Set(caminhoDe()) }) || r.melhor;
    await new Promise(ok => setTimeout(ok, Math.max(0, 450 - (Date.now() - t0))));
    if (!vivo || g !== geracao || ultimo().fen !== fen) return;
    pensando = false;
    if (!r?.melhor) return desenhar('O computador não conseguiu responder. Recomece a partida.');
    aplicar(deUci(r.melhor)); if (adv) ultimo().adv = adv; bater(outro(voce)); guardar(); desenhar(); vez();
  }
  // Sorteia entre os lances que já jogaram contra você nesta posição, na proporção em que apareceram.
  function doAdversario() {
    const ls = lancesContra(minhas, hist.slice(1).map(x => x.san), voce); if (!ls.length) return null; const x = sortear(ls);
    try { return { ...x, lan: new Chess(jogo.fen()).move(x.san).lan }; } catch { return null; }
  }

  function aplicar(m) {
    const r = jogo.move(m.san || m); hist.push({ fen: jogo.fen(), san: r.san, uci: r.lan, de: r.from, para: r.to });
  }

  function jogar(m) {
    if (pensando || ver !== null || fimDeJogo() || jogo.turn() !== voce) return;
    try { aplicar(m); } catch { return; }
    bater(voce); guardar(); desenhar(); vez();
  }

  async function dica() {
    if (pensando || ver !== null || fimDeJogo() || jogo.turn() !== voce) return;
    const fen = ultimo().fen, g = geracao; mesa.tab.livre = false; pensando = true; desenhar('Procurando o melhor lance…');
    const r = await analista.avaliar(fen, 14).catch(() => null);
    if (!vivo || g !== geracao) return;
    pensando = false; ver = null; dicas++; guardar(); desenhar(r?.melhor ? 'A seta mostra o lance que o Stockfish prefere aqui.' : 'Não foi possível calcular a dica agora.');
    if (r?.melhor) mesa.tab.apontar([[r.melhor.slice(0, 2), r.melhor.slice(2, 4), 'motor']]);
  }

  // corrigindo: o lance que saiu do treino volta sem contar como lance voltado.
  function voltar(corrigindo) {
    if (pensando) return; desvio = null;
    // Volta até a última vez em que era a sua vez, sem passar da posição escolhida.
    let tirou = 0;
    while (hist.length - 1 > inicio.length && (tirou === 0 || jogo.turn() !== voce)) { jogo.undo(); hist.pop(); tirou++; }
    if (tirou && !corrigindo) voltas++;
    if (ritmo) { pararRelogio(); if (novos().length) { correndo = jogo.turn(); desde = Date.now(); } pintarRelogio(); }
    ver = null; guardar(); desenhar(); vez();
  }

  mesa.roteiro.onclick = e => { if (!e.target.closest('[data-reiniciar]')) return; reiniciar(); if (mesa.jogo.getBoundingClientRect().top < 0) scrollTo(0, 0); };
  mesa.painel.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.i) ir(+b.dataset.i);
    else if ('atual' in b.dataset) ir('fim');
    else if ('voltar' in b.dataset) voltar();
    else if ('corrigir' in b.dataset) voltar(true);
    else if ('seguir' in b.dataset) { desvio = null; treino.livre = true; if (ritmo) { correndo = jogo.turn(); desde = Date.now(); } vez(); }
    else if ('dica' in b.dataset) dica();
    else if ('reiniciar' in b.dataset) reiniciar();
  };
  reiniciar(guardada?.u && guardada.c === caminho && guardada.v === voce ? guardada : null, true);
  return () => { vivo = false; clearInterval(batida); if (correndo) { pararRelogio(); guardar(); } analista.fechar(); mesa.fechar(); };
}

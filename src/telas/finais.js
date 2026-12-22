// Finais básicos: você joga a posição contra o Stockfish, e o app avisa na hora em que um lance muda o resultado.
import { Chess } from 'chess.js';
import { miniatura } from '../tabuleiro.js';
import { Mesa, planilha, centrar } from './mesa.js';
import { lance, caminhoFen } from '../notacao.js';
import { Analista } from '../analista.js';
import { registro, concluir, vencida, dominada, situacao, emDias } from '../progresso.js';
import { FINAIS, idFinal, esperado, resultado, reiEPeao, fimDoFinal, lanceIncomodo } from '../finais.mjs';

const PROF = 14, deUci = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
const OBJETIVO = { mate: 'Dê mate', ganhar: 'Ganhe', empate: 'Segure o empate' };

export function telaFinais(el, qual) {
  const f = FINAIS.find(x => x.id === qual); if (f) return exercicio(el, f);
  const grupos = [...new Set(FINAIS.map(x => x.grupo))], feitos = FINAIS.filter(x => registro(idFinal(x))?.etapa).length, prox = FINAIS.find(x => vencida(idFinal(x))) || FINAIS.find(x => !registro(idFinal(x)));
  const casa = x => { const k = idFinal(x); return vencida(k) ? 'rever' : dominada(k) ? 'dominada' : registro(k)?.etapa ? 'treinada' : ''; };
  el.innerHTML = `<div class="catalogo"><header class="abre"><div><h1>Finais básicos</h1><p>${FINAIS.length} posições que decidem partidas. Você joga contra o Stockfish, e o app avisa quando um lance deixa escapar a vitória ou o empate.</p></div>
      <div class="retomar">${prox ? `<a class="bt forte" href="#/finais/${prox.id}">${vencida(idFinal(prox)) ? 'Revisar' : feitos ? 'Continuar' : 'Começar'}: ${prox.nome}</a>` : '<span class="fraco">Finais em dia. Eles voltam nos dias marcados.</span>'}</div></header>
    <div class="grupos">${grupos.map(g => `<section><h2>${g} <span class="fileira" aria-hidden="true">${FINAIS.filter(x => x.grupo === g).map(x => `<i class="${casa(x)}"></i>`).join('')}</span></h2><div class="grade">${FINAIS.filter(x => x.grupo === g).map(x => `<a class="aula" href="#/finais/${x.id}">${miniatura(x.fen, x.lado)}<div><h3>${x.nome}</h3><p>${x.resumo}</p><small>${x.nivel}${situacao(idFinal(x)) ? `, ${situacao(idFinal(x))}` : ''}</small></div></a>`).join('')}</div></section>`).join('')}</div></div>`;
}

function exercicio(el, f) {
  const analista = new Analista(), alvo = esperado(f), nomeAlvo = f.meta === 'empate' ? 'o empate' : 'a vitória';
  let jogo, hist, feitos, erros, seguidas, ajuda, ocupado, acabou, vivo = true, geracao = 0, ver = null;
  const ir = k => { const n = hist.length - 1, i = ver ?? n, x = Math.min(n, Math.max(0, { ini: 0, ant: i - 1, prox: i + 1, fim: n }[k] ?? k)); ver = x === n ? null : x; por(); planilhar(); };
  const mesa = new Mesa(el, { orient: f.lado, motor: false, aoJogar: jogar, navegar: ir, tabuleiroPrimeiro: true });
  mesa.roteiro.innerHTML = `<a class="volta" href="#/finais">Todos os finais</a><h2>${f.nome}</h2><p class="ficha">${f.resumo}</p>
    <h3 class="sub">Como fazer</h3><ol class="passos">${f.passos.map(p => `<li>${p}</li>`).join('')}</ol><p class="aviso-final"><b>Cuidado.</b> ${f.cuidado}</p>`;

  const DICA = '<button class="bt" data-peca>Dica: qual peça</button><button class="bt" data-lance>Mostrar o lance</button>';
  const RECOMECAR = '<button class="bt" data-de-novo>Recomeçar</button>';
  function por(setas) { const u = hist[ver ?? hist.length - 1]; mesa.mostrar(u.fen, { de: u.de, para: u.para, setas }); mesa.tab.livre = !ocupado && !acabou && ver === null; }
  function planilhar() {
    const p = mesa.painel.querySelector('.lances-final'); if (!p) return;
    const pre = f.lado === 'b' ? 1 : 0, sans = hist.slice(1).map(x => x.san);
    p.innerHTML = sans.length ? planilha(pre ? ['…', ...sans] : sans, (ver ?? hist.length - 1) + pre) : ''; centrar(mesa.painel);
  }
  function quadro(titulo, corpo, classe = '', acoes = DICA + RECOMECAR) {
    const conta = f.meta === 'empate' ? `Lance ${Math.min(feitos + 1, f.n)} de ${f.n}` : f.ideal ? `Lance ${feitos + 1}. Com jogo perfeito, o mate sai em ${f.ideal}` : `Lance ${feitos + 1}`;
    mesa.painel.innerHTML = `<div class="treino ${classe}"><p class="rotulo">${acabou ? f.nome : conta}</p><div class="fala" aria-live="polite"><p class="lance">${titulo}</p><p class="nota">${corpo}</p></div><div class="acoes">${acoes}</div><div class="lances-final"></div></div>`;
    planilhar();
  }
  const vez = corpo => quadro(`${OBJETIVO[f.meta]}, de ${f.lado === 'w' ? 'Brancas' : 'Negras'}`, corpo);

  function comecar() {
    jogo = new Chess(f.fen); hist = [{ fen: f.fen }]; feitos = erros = seguidas = 0; ajuda = ocupado = acabou = false; ver = null; geracao++;
    por(); vez(f.meta === 'empate' ? `O adversário tem mais peças, mas a posição é empate. Segure por ${f.n} lances.` : f.meta === 'mate' ? 'O adversário só tem o rei. Leve-o até o mate.' : 'A vitória está na posição. O exercício termina quando você promove um peão ou o adversário fica só com o rei.');
  }
  // A posição mantém o que o final promete? Devolve também a melhor resposta do adversário.
  async function julgar(fen) {
    if (new Chess(fen).isGameOver()) return { ok: resultado(fen) === alvo };
    const r = await analista.avaliar(fen, PROF).catch(() => null); if (!r) return null;
    return { ok: resultado(fen, r) === alvo, melhor: r.melhor };
  }
  function aplicar(m) { const r = jogo.move(m); hist.push({ fen: jogo.fen(), san: r.san, de: r.from, para: r.to }); return r; }

  async function jogar(m) {
    if (ocupado || acabou || ver !== null) return;
    let r; try { r = aplicar(m); } catch { return; }
    feitos++; const g = geracao, fim = fimDoFinal(f, jogo, feitos);
    if (fim && fim.motivo !== 'segurou' && (fim.ok || ['repetição', 'cinquenta'].includes(fim.motivo))) return terminar(fim);
    if (fim && !fim.ok) return errou(r, fim.motivo === 'afogamento' ? 'O rei adversário ficou sem lances e não está em xeque: é afogamento, empate.' : 'Assim não sobra material para dar mate.');
    ocupado = true; por(); quadro('O adversário pensa…', `Você jogou <b>${lance(r.san)}</b>.`, '', '');
    const t0 = Date.now(), fen = jogo.fen(), x = await julgar(fen);
    if (!vivo || g !== geracao) return;
    if (!x) { ocupado = false; return quadro('O motor não respondeu', 'Recomece o exercício para tentar de novo.', 'erro', RECOMECAR); }
    if (!x.ok) { ocupado = false; return errou(r, x.melhor ? `O adversário responde <b>${lance(new Chess(fen).move(deUci(x.melhor)).san)}</b> e ${nomeAlvo} escapa.` : `Com ele, ${nomeAlvo} escapa.`); }
    // O último lance do empate e a promoção só valem depois de conferidos.
    if (fim) return terminar(fim);
    if (f.meta === 'ganhar' && r.promotion) return terminar({ ok: true, motivo: 'promoveu' });
    const resposta = f.meta === 'empate' && reiEPeao(fen) ? lanceIncomodo(fen) || x.melhor : x.melhor;
    await new Promise(ok => setTimeout(ok, Math.max(0, 450 - (Date.now() - t0)))); if (!vivo || g !== geracao) return;
    ocupado = false; seguidas = 0; const y = aplicar(deUci(resposta)), depois = fimDoFinal(f, jogo, feitos);
    if (depois) return terminar(depois);
    por(); vez(`O adversário jogou <b>${lance(y.san)}</b>${jogo.inCheck() ? ', com xeque' : ''}.`);
  }
  function errou(r, porque) {
    jogo.undo(); hist.pop(); feitos--; erros++; seguidas++; ocupado = false; por(); mesa.tab.errar(r.to);
    if (seguidas >= 2) return mostrar(`${lance(r.san)} também não serve. ${porque}`);
    quadro(`${lance(r.san)} muda o resultado`, `${porque} O lance foi desfeito: tente outro.`, 'erro');
  }
  // Um lance que mantém o resultado: o do motor, se servir; senão, o primeiro que servir.
  async function bom() {
    const fen = jogo.fen(), r = await analista.avaliar(fen, PROF + 2).catch(() => null), lista = new Chess(fen).moves({ verbose: true }).map(m => m.lan);
    for (const u of [r?.melhor, ...lista].filter(Boolean)) { const j = new Chess(fen); j.move(deUci(u)); if ((await julgar(j.fen()))?.ok) return u; }
    return null;
  }
  async function ajudar(mostrarLance, antes = '') {
    if (ocupado || acabou) return; ver = null; ajuda = true; ocupado = true; const g = geracao; quadro('Procurando…', antes, 'dica', '');
    const u = await bom(); if (!vivo || g !== geracao) return; ocupado = false; por();
    if (!u) return quadro('Sem dica agora', 'O motor não respondeu. Tente de novo.', 'dica');
    if (mostrarLance) { mesa.tab.apontar([[u.slice(0, 2), u.slice(2, 4)]]); quadro(`Jogue ${lance(new Chess(jogo.fen()).move(deUci(u)).san)}`, `${antes} É o lance da seta.`, 'dica', RECOMECAR); }
    else { mesa.tab.citar([u.slice(0, 2)], []); quadro('Mexa esta peça', 'Releia "Como fazer": qual dos passos vale agora?', 'dica', `<button class="bt" data-lance>Mostrar o lance</button>${RECOMECAR}`); }
  }
  const mostrar = antes => ajudar(true, antes);

  function terminar({ ok, motivo }) {
    acabou = true; por(); const limpa = ok && !erros && !ajuda, dias = concluir(idFinal(f), limpa), i = FINAIS.indexOf(f), prox = FINAIS[i + 1];
    const FEITO = { mate: `Mate em ${feitos} lances.${f.ideal ? feitos <= f.ideal + 3 ? ' Quase o caminho mais curto possível.' : ` O caminho mais curto tem ${f.ideal}: repita e tente encurtar.` : ''}`, promoveu: 'O peão virou dama, e a vantagem é decisiva.', 'material de mate': 'O adversário ficou só com o rei, e você tem material de sobra. O que falta é o mate básico.', afogamento: 'O seu rei ficou sem lances: afogamento, e a partida empata.', material: 'Não sobrou material para ninguém dar mate.', 'sem peças': 'O adversário não tem mais com que ganhar.', 'repetição': 'A mesma posição se repetiu três vezes: empate.', cinquenta: 'Cinquenta lances sem captura nem lance de peão: empate.', segurou: `Você segurou ${f.n} lances, e a posição continua empatada. A defesa está dominada.` }[motivo];
    const perdeu = { 'repetição': 'A mesma posição se repetiu três vezes, e isso é empate. Procure progredir a cada lance.', cinquenta: 'Passaram cinquenta lances sem captura nem lance de peão, e isso é empate. Releia os passos e tente de novo.' }[motivo] || FEITO;
    quadro(ok ? limpa ? 'Final resolvido, sem erros' : 'Final resolvido' : 'A partida empatou', `${ok ? FEITO : perdeu}${ok && erros ? ` ${erros === 1 ? 'Um lance precisou' : `${erros} lances precisaram`} ser desfeito${erros === 1 ? '' : 's'}.` : ''} Este final volta ${emDias(dias)}.`, ok ? 'certo' : 'erro',
      `${ok && prox ? `<a class="bt forte" href="#/finais/${prox.id}">Próximo: ${prox.nome}</a>` : ''}<button class="bt ${ok && prox ? '' : 'forte'}" data-de-novo>Jogar de novo</button><a class="bt" href="#/explorar/${caminhoFen(f.fen)}">Analisar no laboratório</a>`);
  }
  mesa.painel.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.i) { const i = +b.dataset.i - (f.lado === 'b' ? 1 : 0); if (i > 0) ir(i); }
    else if ('peca' in b.dataset) ajudar(false); else if ('lance' in b.dataset) mostrar(''); else if ('deNovo' in b.dataset) comecar();
  };
  comecar();
  return () => { vivo = false; analista.fechar(); mesa.fechar(); };
}

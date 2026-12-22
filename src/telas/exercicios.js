// Exercícios feitos dos erros do usuário: volta à posição da partida e pede um lance melhor.
// O Stockfish corrige: o lance do motor vale, e qualquer outro que mantenha a chance de vitória também.
import { Chess } from 'chess.js';
import { Mesa } from './mesa.js';
import { lance, numero, esc } from '../notacao.js';
import { pvSan } from '../motor.js';
import { Analista, cp, chance } from '../analista.js';
import { carregar, exercicios, fase, ucisCompletos } from '../meujogo.js';
import { registro, concluir, vencida, dominada, emDias } from '../progresso.js';

const RITMOS = { bullet: 'bullet', blitz: 'blitz', rapida: 'rápida', classica: 'clássica', correspondencia: 'por correspondência' };
const san = (fen, uci) => { try { return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san; } catch { return uci; } };
const apos = (fen, uci) => { const j = new Chess(fen); j.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); return j.fen(); };

export function telaExercicios(el) {
  const dados = carregar();
  if (!dados) { location.hash = '#/meu-jogo'; return; }
  const todos = exercicios(dados);
  const hoje = todos.filter(x => vencida(x.id)), novos = todos.filter(x => !registro(x.id)).sort((a, b) => b.g.data - a.g.data || b.grave - a.grave);
  const fila = [...hoje, ...novos];
  const analista = new Analista();
  let n = 0, e, tentativas, viu, acertos = 0;

  const mesa = new Mesa(el, { orient: fila[0]?.g.cor || 'w', motor: false, aoJogar: jogar });
  const roteiro = () => {
    mesa.roteiro.innerHTML = `<a class="volta" href="#/meu-jogo">Meu jogo</a><h2>Seus erros viram exercícios</h2>
      <p class="ficha">${todos.length} ${todos.length === 1 ? 'exercício' : 'exercícios'} no total<br><small>${hoje.length} para revisar hoje, ${novos.length} ${novos.length === 1 ? 'novo' : 'novos'}, ${(k => `${k} ${k === 1 ? 'dominado' : 'dominados'}`)(todos.filter(x => dominada(x.id)).length)}</small></p>
      ${fila.length ? `<progress max="${fila.length}" value="${n}" aria-label="Exercícios feitos"></progress><p class="placar">${acertos} de ${n} resolvidos de primeira</p>` : ''}`;
  };
  function quadro(titulo, corpo, classe = '', acoes = '') {
    mesa.painel.innerHTML = `<div class="treino ${classe}"><p class="rotulo">Exercício ${Math.min(n + 1, fila.length)} de ${fila.length}${e ? ` · ${e.grave ? 'erro grave' : 'erro'} no ${fase(e.k)}` : ''}</p>
      <div class="fala" aria-live="polite"><p class="lance">${titulo}</p><p class="nota">${corpo}</p></div><div class="acoes">${acoes}</div></div>`;
  }
  // A ajuda vem em dois passos: primeiro a peça, depois o lance. Nos dois casos o exercício volta amanhã.
  const RESPOSTA = '<button class="bt" data-resposta>Mostrar a resposta</button>';
  const DICA = `<button class="bt" data-peca>Dica: qual peça</button>${RESPOSTA}`;

  function abrir() {
    roteiro();
    if (n >= fila.length) return fim();
    e = fila[n]; tentativas = 0; viu = false;
    const ucis = ucisCompletos(e.g), ant = ucis[e.k - 1];
    if (mesa.tab.orient !== e.g.cor) mesa.tab.virar(e.g.cor);
    mesa.mostrar(e.fen, ant ? { de: ant.slice(0, 2), para: ant.slice(2, 4) } : {}); mesa.tab.livre = true;
    const g = e.g, quando = new Date(g.data).toLocaleDateString('pt-BR');
    quadro(`${numero(e.k)} Ache um lance melhor`,
      `Partida ${RITMOS[g.ritmo] || ''} contra ${esc(g.adv)}${g.eloAdv ? ` (${g.eloAdv})` : ''}, em ${quando}. Aqui você jogou <b>${lance(e.jogado)}</b>, e sua chance de vitória caiu de ${e.antes}% para ${e.depois}%.`, '', DICA);
  }

  async function jogar(m) {
    if (!e || !mesa.tab.livre) return;
    const uci = m.from + m.to + (m.promotion || '');
    if (uci === e.uci) { mesa.tab.errar(m.to); return quadro('Esse foi o lance da partida', 'Procure outro: a ideia é achar o que você deixou passar.', 'erro', DICA); }
    if (uci === e.melhor) return acertou(uci);
    mesa.tab.livre = false; quadro('Conferindo com o Stockfish…', `Você jogou ${lance(san(e.fen, uci))}.`);
    const depois = apos(e.fen, uci), r = await analista.avaliar(depois, 10).catch(() => null);
    if (!r || fila[n] !== e) return;
    const alt = chance(-cp(r));
    if (alt >= e.antes - 5) return acertou(uci);
    tentativas++; mesa.tab.livre = true; mesa.mostrar(e.fen, {}); mesa.tab.errar(m.to);
    const resposta = r.melhor ? ` Depois dele, o adversário joga <b>${lance(san(depois, r.melhor))}</b> e sua chance fica em ${Math.round(alt)}%.` : '';
    if (tentativas >= 2) return mostrar(`${lance(san(e.fen, uci))} também não resolve.${resposta}`);
    quadro('Ainda não', `${lance(san(e.fen, uci))} não basta.${resposta} Tente de novo.`, 'erro', DICA);
  }

  function peca() {
    viu = true; mesa.tab.citar([e.melhor.slice(0, 2)], []);
    quadro('Mexa esta peça', 'Qual é o melhor lance com ela? Procure xeques, capturas e ameaças.', 'dica', RESPOSTA);
  }
  function mostrar(antes = '') {
    viu = true; mesa.tab.livre = true; mesa.mostrar(e.fen, {});
    mesa.tab.apontar([[e.melhor.slice(0, 2), e.melhor.slice(2, 4)]]);
    quadro(`Resposta: ${lance(san(e.fen, e.melhor))}`, `${antes} Jogue o lance da seta para ver a explicação.`, 'dica');
  }

  function acertou(uci) {
    const primeira = !tentativas && !viu, linha = pvSan(e.fen, e.linha, 6), j = new Chess(e.fen); const mv = j.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    if (primeira) acertos++;
    const dias = concluir(e.id, primeira); n++; roteiro();
    mesa.tab.livre = false; mesa.mostrar(j.fen(), { de: mv.from, para: mv.to });
    const melhor = san(e.fen, e.melhor), outro = uci !== e.melhor;
    const refut = e.refut ? ` Na partida, ${lance(e.jogado)} permitia <b>${lance(san(apos(e.fen, e.uci), e.refut))}</b>.` : '';
    const ucis = ucisCompletos(e.g).slice(0, e.k);
    quadro(`${lance(mv.san)}, ${primeira ? 'acertou de primeira' : 'isso mesmo'}`,
      `${outro ? `Seu lance também mantém a posição. O motor prefere <b>${lance(melhor)}</b>. ` : ''}Linha do motor: ${linha.map((s, i) => `${(e.k + i) % 2 === 0 || !i ? `${numero(e.k + i)} ` : ''}${lance(s)}`).join(' ')}.${refut} Este exercício volta ${emDias(dias)}.`, 'certo',
      `<button class="bt forte" data-proximo>${n < fila.length ? 'Próximo exercício' : 'Terminar'}</button><a class="bt" href="#/explorar/${ucis.join('-')}">Analisar a posição no laboratório</a><a class="bt" href="#/jogar/${ucis.join('-') || 'inicio'}/${e.g.cor}">Jogar a posição contra o computador</a>`);
    mesa.painel.querySelector('[data-proximo]').focus({ preventScroll: true });
  }

  function fim() {
    e = null; mesa.tab.livre = false;
    if (!fila.length) {
      const proximos = todos.filter(x => registro(x.id)).length;
      quadro(todos.length ? 'Nada para revisar hoje' : 'Ainda não há exercícios',
        todos.length ? `Os ${proximos} exercícios já feitos voltam nos dias marcados. Analise mais partidas no Meu Jogo para ganhar exercícios novos.` : 'Analise suas partidas no Meu Jogo: cada erro encontrado vira um exercício aqui.', '',
        '<a class="bt forte" href="#/meu-jogo">Ir para Meu Jogo</a>');
      return;
    }
    quadro('Sessão concluída', `Você resolveu ${acertos} de ${fila.length} exercícios de primeira. Os que você errou voltam amanhã; os outros, mais adiante.`, 'certo', '<a class="bt forte" href="#/meu-jogo">Voltar ao Meu Jogo</a>');
  }

  mesa.painel.onclick = ev => {
    if (ev.target.closest('[data-peca]')) peca();
    else if (ev.target.closest('[data-resposta]')) mostrar();
    else if (ev.target.closest('[data-proximo]')) abrir();
  };
  abrir();
  return () => { analista.fechar(); mesa.fechar(); };
}

// Táticas das aberturas: golpes curtos, tirados de partidas reais, que nasceram das aberturas das aulas.
import { Chess } from 'chess.js';
import { aulas, taticas, idTatica } from '../livro.js';
import { miniatura } from '../tabuleiro.js';
import { Mesa } from './mesa.js';
import { lance, numero, esc, limpo, caminhoFen } from '../notacao.js';
import { registro, concluir, vencida, dominada, emDias } from '../progresso.js';
import { repertorio } from '../repertorio.js';
import { tocar } from '../som.js';
import { caixa, termos, combina } from '../busca.js';

// As táticas são separadas por aula, então só contam as linhas do repertório que vêm de uma.
const doRepertorio = () => repertorio().filter(l => !l.chave);
const POR_SESSAO = 10;
// Cada golpe em uma frase. Os nomes são os da base do Lichess.
const GOLPES = {
  smotheredMate: ['Mate sufocado', 'O rei está cercado pelas próprias peças, e o cavalo dá o mate.'],
  mateIn1: ['Mate em um lance', 'Antes de qualquer plano, confira todos os xeques.'],
  mateIn2: ['Mate em dois lances', 'O primeiro lance tira as saídas do rei; o segundo termina.'],
  mateIn3: ['Mate em três lances', 'Uma sequência de ameaças que não deixa tempo para a defesa.'],
  fork: ['Garfo', 'Uma peça ataca dois alvos de uma vez, e só um deles se salva.'],
  discoveredAttack: ['Ataque descoberto', 'Uma peça sai da frente e a de trás passa a atacar.'],
  discoveredCheck: ['Xeque descoberto', 'A peça que sai da frente faz o que quiser: o adversário precisa cuidar do rei.'],
  doubleCheck: ['Xeque duplo', 'Duas peças dão xeque juntas, e só o rei pode responder.'],
  pin: ['Cravada', 'A peça não pode sair do lugar, porque atrás dela há outra mais valiosa.'],
  skewer: ['Espeto', 'A peça valiosa sai da linha e entrega a que estava atrás.'],
  trappedPiece: ['Peça presa', 'A peça atacada não tem casa segura para onde ir.'],
  deflection: ['Desvio', 'A peça que defendia é obrigada a sair do posto.'],
  attraction: ['Atração', 'Um sacrifício puxa o rei ou a dama para uma casa ruim.'],
  capturingDefender: ['Eliminar o defensor', 'Capture a peça que protege, e o resto cai.'],
  intermezzo: ['Lance intermediário', 'Antes de recapturar, há uma ameaça maior a fazer.'],
  xRayAttack: ['Raio X', 'A peça age através de outra que está no caminho.'],
  clearance: ['Abrir caminho', 'Uma peça sai da casa ou da linha de que outra precisa.'],
  interference: ['Interferência', 'Uma peça no meio do caminho corta a ligação entre duas do adversário.'],
  sacrifice: ['Sacrifício', 'Entregar material agora rende mais logo depois.'],
  attackingF2F7: ['Ataque a f2 ou f7', 'No começo da partida, só o rei defende essa casa.'],
  hangingPiece: ['Peça solta', 'Havia uma peça sem defesa. Procure por elas a cada lance.'],
  exposedKing: ['Rei exposto', 'Sem peões à frente, o rei vira alvo.'],
  kingsideAttack: ['Ataque ao roque', 'As peças se juntam contra o rei rocado.'],
  advancedPawn: ['Peão avançado', 'Um peão perto da promoção vale como uma peça.'],
  promotion: ['Promoção', 'O peão chega ao fim e muda a partida.'],
  defensiveMove: ['Defesa precisa', 'Às vezes o golpe é o único lance que segura a posição.'],
  quietMove: ['Lance quieto', 'Sem xeque nem captura, mas a ameaça não tem resposta.'],
};
const de = a => taticas.filter(t => t.a === a.id), novas = v => v.filter(t => !registro(idTatica(t))), paraHoje = v => v.filter(t => vencida(idTatica(t)));
const deUci = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

export function telaTaticas(el, qual) {
  if (!qual) return lista(el);
  const a = aulas.find(x => x.id === qual), minhas = new Set(doRepertorio().map(l => l.aula.id));
  const grupo = a ? de(a) : qual === 'repertorio' ? taticas.filter(t => minhas.has(t.a)) : qual === 'hoje' || qual === 'todas' ? taticas : null;
  if (!grupo) { location.hash = '#/taticas'; return; }
  return sessao(el, qual, a, grupo);
}

function lista(el) {
  const hoje = paraHoje(taticas).length, feitas = taticas.length - novas(taticas).length, rep = doRepertorio().length;
  el.innerHTML = `<div class="catalogo"><header class="abre"><div><h1>Táticas das aberturas</h1>
      <p>${taticas.length} golpes curtos de partidas reais, separados pela abertura de onde nasceram. ${feitas ? `Você já fez ${feitas}.` : 'Escolha a abertura que você joga e aprenda a reconhecê-los.'}</p></div>
      <div class="retomar">${hoje ? `<a class="bt forte" href="#/taticas/hoje">Revisar ${hoje} de hoje</a>` : ''}${rep ? `<a class="bt ${hoje ? '' : 'forte'}" href="#/taticas/repertorio">Do meu repertório</a>` : ''}<a class="bt ${hoje || rep ? '' : 'forte'}" href="#/taticas/todas">Misturar todas</a></div></header>
    <form class="filtros" role="search">${caixa({ dica: 'Buscar abertura', rotulo: 'Buscar táticas de uma abertura' })}</form>
    <div class="grade taticas">${aulas.filter(a => de(a).length).map(a => {
      const v = de(a), n = v.length - novas(v).length, dom = v.filter(t => dominada(idTatica(t))).length, h = paraHoje(v).length;
      return `<a class="aula" data-id="${a.id}" href="#/taticas/${a.id}">${miniatura(a.fen, a.lado)}<div><h3>${a.nome}</h3><p>${plural(v.length, 'golpe', 'golpes')}${n ? `, ${n} ${n === 1 ? 'feito' : 'feitos'}` : ''}</p><small>${h ? `${h} para revisar hoje` : dom ? plural(dom, 'dominado', 'dominados') : `Dificuldade de ${v[0].n} a ${v.at(-1).n}`}</small>
        <span class="fileira" aria-hidden="true">${v.map(t => { const k = idTatica(t); return `<i class="${vencida(k) ? 'rever' : dominada(k) ? 'dominada' : registro(k)?.etapa ? 'treinada' : ''}"></i>`; }).join('')}</span></div></a>`; }).join('')}</div><p class="vazio" hidden>Nenhuma abertura com esse nome tem táticas.</p></div>`;
  const f = el.querySelector('form'); f.onsubmit = e => e.preventDefault();
  f.oninput = () => { const ts = termos(f.busca.value); let n = 0; el.querySelectorAll('.taticas .aula').forEach(c => { c.hidden = !combina(limpo(c.querySelector('h3').textContent), ts); n += !c.hidden; }); el.querySelector('.vazio').hidden = n > 0; };
}

function sessao(el, qual, a, grupo) {
  // Primeiro as revisões do dia; depois as novas, das mais fáceis para as mais difíceis (misturadas quando são de várias aberturas).
  const ordem = v => a ? v : [...v].sort((x, y) => Math.floor(x.n / 150) - Math.floor(y.n / 150) || Math.random() - .5);
  const fila = [...paraHoje(grupo), ...(qual === 'hoje' ? [] : ordem(novas(grupo)))].slice(0, POR_SESSAO);
  let n = 0, t, m, k, jogo, erros, ajuda, seguidas, acertos = 0, timer, vivo = true;
  const mesa = new Mesa(el, { orient: a?.lado || 'w', motor: false, aoJogar: jogar, tabuleiroPrimeiro: true });
  const titulo = a ? a.nome : { hoje: 'Revisão de hoje', repertorio: 'Do meu repertório', todas: 'Todas as aberturas' }[qual];
  const roteiro = () => {
    mesa.roteiro.innerHTML = `<a class="volta" href="#/taticas">Todas as táticas</a><h2>${titulo}</h2>
      <p class="ficha">${plural(grupo.length, 'golpe', 'golpes')}<br><small>${paraHoje(grupo).length} para revisar hoje, ${plural(novas(grupo).length, 'novo', 'novos')}</small></p>
      ${fila.length ? `<progress max="${fila.length}" value="${n}" aria-label="Golpes feitos nesta sessão"></progress><p class="placar">${n ? `${acertos} de ${n} de primeira` : `Sessão de ${plural(fila.length, 'golpe', 'golpes')}`}</p>` : ''}${a ? `<div class="acoes coluna"><a class="bt" href="#/aula/${a.id}">Ver a aula</a></div>` : ''}`;
  };
  const RESPOSTA = '<button class="bt" data-resposta>Mostrar o lance</button>', DICA = `<button class="bt" data-peca>Dica: qual peça</button>${RESPOSTA}`;
  function quadro(tit, corpo, classe = '', acoes = '') {
    mesa.painel.innerHTML = `<div class="treino ${classe}"><p class="rotulo">${t ? `Golpe ${Math.min(n + 1, fila.length)} de ${fila.length}${a ? '' : `, da aula ${aulas.find(x => x.id === t.a).nome}`}` : titulo}</p>
      <div class="fala" aria-live="polite"><p class="lance">${tit}</p><p class="nota">${corpo}</p></div><div class="acoes">${acoes}</div></div>`;
  }
  const cor = () => t.f.split(' ')[1] === 'w' ? 'b' : 'w', por = r => mesa.mostrar(jogo.fen(), r ? { de: r.from, para: r.to } : {});

  function abrir() {
    clearTimeout(timer); t = fila[n]; roteiro(); if (!t) return fim();
    m = t.s.split(' '); k = 0; erros = seguidas = 0; ajuda = false; jogo = new Chess(t.f);
    if (mesa.tab.orient !== cor()) mesa.tab.virar(cor());
    por(); mesa.tab.livre = false; quadro(`${cor() === 'w' ? 'Brancas' : 'Negras'} jogam`, 'Veja o último lance do adversário.');
    timer = setTimeout(responder, 650);
  }
  // O adversário joga o lance dele; depois é a sua vez.
  function responder() {
    if (!vivo) return; const r = jogo.move(deUci(m[k])); k++; seguidas = 0; por(r); mesa.tab.livre = true;
    quadro(k === 1 ? `${cor() === 'w' ? 'Brancas' : 'Negras'} jogam e ganham vantagem` : 'Continue', `O adversário jogou <b>${lance(r.san)}</b>. ${k === 1 ? 'Procure xeques, capturas e ameaças.' : 'Qual é o próximo lance?'}`, '', DICA);
  }
  function jogar(x) {
    if (!t || !mesa.tab.livre) return;
    const uci = x.from + x.to + (x.promotion || ''), teste = new Chess(jogo.fen()), r = teste.move(x);
    // Qualquer mate serve, mesmo que não seja o da solução.
    if (uci !== m[k] && !teste.isCheckmate()) {
      erros++; seguidas++; mesa.tab.errar(x.to);
      if (seguidas >= 2) return mostrar(`${lance(r.san)} também não resolve.`);
      return quadro('Ainda não', `${lance(r.san)} deixa o golpe passar. Tente de novo.`, 'erro', DICA);
    }
    jogo.move(x); k = teste.isCheckmate() ? m.length : k + 1; por(r); mesa.tab.livre = false;
    if (k >= m.length) return acertou(r);
    quadro(`${lance(r.san)}, isso`, 'O adversário responde…', 'certo'); timer = setTimeout(responder, 650);
  }
  function peca() {
    ajuda = true; mesa.tab.citar([m[k].slice(0, 2)], []); quadro('Mexa esta peça', 'O que ela pode atacar, capturar ou ameaçar?', 'dica', RESPOSTA);
  }
  function mostrar(antes = '') {
    ajuda = true; mesa.tab.apontar([[m[k].slice(0, 2), m[k].slice(2, 4)]]);
    quadro(`Jogue ${lance(new Chess(jogo.fen()).move(deUci(m[k])).san)}`, `${antes} Faça o lance da seta para continuar.`, 'dica');
  }
  function acertou(r) {
    const primeira = !erros && !ajuda, dias = concluir(idTatica(t), primeira); if (primeira) acertos++; n++; roteiro(); setTimeout(() => { if (vivo) tocar('certo'); }, 220);
    const j = new Chess(t.f), base = (+t.f.split(' ')[5] - 1) * 2 + (t.f.split(' ')[1] === 'w' ? 0 : 1);
    const linha = m.map((u, i) => { const s = j.move(deUci(u)).san; return `${(base + i) % 2 === 0 || !i ? `${numero(base + i)} ` : ''}${lance(s)}`; }).join(' ');
    const nomes = t.g.map(g => GOLPES[g]).filter(Boolean), aula = aulas.find(x => x.id === t.a), pos = new Chess(t.f); pos.move(deUci(m[0]));
    mesa.painel.innerHTML = `<div class="treino certo"><p class="rotulo">Golpe ${n} de ${fila.length}</p><div class="fala" aria-live="polite"><p class="lance">${lance(r.san)}, ${primeira ? 'acertou de primeira' : 'isso mesmo'}</p>
      ${nomes.slice(0, 2).map(([a1, b1]) => `<p class="nota"><b>${a1}.</b> ${b1}</p>`).join('')}
      <p class="nota">A sequência: ${linha}. Este golpe volta ${emDias(dias)}.</p><p class="fraco">Dificuldade ${t.n}, na escala de rating do Lichess.</p></div>
      <div class="acoes"><button class="bt forte" data-proximo>${n < fila.length ? 'Próximo golpe' : 'Terminar'}</button><a class="bt" href="#/explorar/${caminhoFen(pos.fen())}">Analisar no laboratório</a>${a ? '' : `<a class="bt" href="#/aula/${aula.id}">Ver a aula ${esc(aula.nome)}</a>`}</div></div>`;
    mesa.painel.querySelector('[data-proximo]').focus({ preventScroll: true });
  }
  function fim() {
    mesa.tab.livre = false; t = null;
    if (!fila.length) {
      jogo = new Chess(a?.fen || undefined); por();
      return quadro(qual === 'hoje' ? 'Nada para revisar hoje' : 'Tudo feito por aqui', qual === 'hoje' ? 'Os golpes já feitos voltam nos dias marcados.' : 'Você já resolveu todos os golpes deste grupo. Eles voltam nos dias marcados para revisão.', 'certo', '<a class="bt forte" href="#/taticas">Escolher outra abertura</a>');
    }
    const restam = paraHoje(grupo).length + (qual === 'hoje' ? 0 : novas(grupo).length);
    quadro('Sessão concluída', `Você acertou ${acertos} de ${fila.length} de primeira. Os que pediram ajuda voltam amanhã; os outros, mais adiante.`, 'certo',
      `${restam ? `<button class="bt forte" data-mais>Mais ${Math.min(restam, POR_SESSAO)}</button>` : ''}<a class="bt ${restam ? '' : 'forte'}" href="#/taticas">Escolher outra abertura</a>`);
  }
  mesa.painel.onclick = e => {
    if (e.target.closest('[data-peca]')) peca(); else if (e.target.closest('[data-resposta]')) mostrar(); else if (e.target.closest('[data-proximo]')) abrir();
    else if (e.target.closest('[data-mais]')) dispatchEvent(new HashChangeEvent('hashchange'));
  };
  abrir();
  return () => { vivo = false; clearTimeout(timer); mesa.fechar(); };
}

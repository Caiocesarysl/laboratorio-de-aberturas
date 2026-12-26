import { aulas, nota } from '../livro.js';
import { Mesa } from './mesa.js';
import { roteiro } from './aula.js';
import { rota } from './catalogo.js';
import { lance, texto, numero } from '../notacao.js';
import { Chess } from 'chess.js';
import { idLinha, situacao, concluir, prefs, salvarPref, emDias } from '../progresso.js';
import { pendencias } from './catalogo.js';
import { paraTreinar, inicioDoTreino } from '../repertorio.js';
import { minhaAula, minhaLinha, minhas } from '../minhas.js';
import { suaNota } from './anotacoes.js';
import { tocar } from '../som.js';

// Roteiro de uma linha sua: as outras linhas da mesma cor.
function vizinhas(linha) {
  const ls = minhas().filter(l => l.lado === linha.lado), k = ls.indexOf(linha), i0 = Math.max(0, Math.min(k - 10, ls.length - 30));
  return `<a class="volta" href="#/repertorio">Meu repertório</a><h2>Minhas linhas</h2><nav aria-label="Minhas linhas">${ls.slice(i0, i0 + 30).map(l => `<a href="${rota('treino', l)}" ${l === linha ? 'aria-current="page"' : ''}><b>${texto(l.nome)}</b><small>${situacao(idLinha(l.aula, l)) || 'ainda não treinada'}</small></a>`).join('')}</nav>`;
}

// modo 'repertorio': ao terminar, segue para a próxima linha do seu repertório.
export function telaTreino(el, id, idx, modo) {
  const propria = id === minhaAula.id, a = propria ? minhaAula : aulas.find(x => x.id === id), linha = propria ? minhaLinha(idx) : a?.linhas[+idx];
  if (!linha) { location.hash = propria ? '#/repertorio' : '#/'; return; }
  if (propria) modo = 'repertorio';
  const n = linha.lances.length, meu = k => (k % 2 === 0) === (linha.lado === 'w');
  const total = linha.lances.filter((_, k) => meu(k)).length;
  const comeco = modo === 'repertorio' ? inicioDoTreino(linha) : 0;
  let i = comeco, falhas = 0, seguidas = 0, feitosAqui = 0, vivo = true, timer, tropecos = new Set();
  const mesa = new Mesa(el, { orient: linha.lado, motor: false, aoJogar: jogar });
  const pintarRoteiro = () => { mesa.roteiro.innerHTML = propria ? vizinhas(linha) : roteiro(a, +idx, 'treino'); };
  pintarRoteiro();

  const por = () => { const p = linha.pos[i]; mesa.mostrar(p.fen, { de: p.de, para: p.para }); };
  // A ajuda vem em dois passos: primeiro a peça, depois o lance.
  const DICA = '<button class="bt" data-peca>Dica: qual peça</button><button class="bt" data-dica>Mostrar o lance</button>';
  const SO_LANCE = '<button class="bt" data-dica>Mostrar o lance</button>';
  function quadro(titulo, corpo, classe = '', acoes = '') {
    const feitos = linha.lances.slice(0, i).filter((_, k) => meu(k)).length;
    mesa.painel.innerHTML = `<div class="treino ${classe}"><p class="rotulo">Treino: ${texto(linha.nome)}</p>
      <progress max="${total}" value="${feitos}" aria-label="Progresso na linha"></progress>
      <div class="fala" aria-live="polite"><p class="lance">${titulo}</p><p class="nota">${corpo}</p></div><div class="acoes">${acoes}</div>
      <label class="chave"><input type="checkbox" data-rapido ${prefs.rapido ? 'checked' : ''}> Avançar sozinho depois do lance certo</label></div>`;
  }
  const explicado = k => `<b>${numero(k - 1)} ${lance(linha.lances[k - 1].san)}${linha.lances[k - 1].sinal || ''}</b> ${texto(nota(linha, k))}${suaNota(linha.pos[k].fen)}`;

  function vez() {
    if (!vivo) return;
    if (i >= n) return fim();
    por(); mesa.tab.livre = meu(i);
    if (!meu(i)) { timer = setTimeout(() => { i++; vez(); }, 500); return; }
    seguidas = 0;
    const pulou = comeco && i <= comeco + 1 && !feitosAqui;
    quadro(`Sua vez, de ${linha.lado === 'w' ? 'Brancas' : 'Negras'}`, (pulou ? 'Hoje você já jogou o começo desta linha em outra, então ela abre aqui. ' : '') + (i ? explicado(i) : 'Jogue o primeiro lance da linha.'), '', DICA + (pulou ? '<button class="bt" data-de-novo>Jogar desde o início</button>' : ''));
  }
  function dica() {
    const l = linha.lances[i]; falhas++; tropecos.add(i);
    mesa.tab.apontar([[l.uci.slice(0, 2), l.uci.slice(2, 4)]]);
    quadro(`Jogue ${lance(l.san)}`, texto(nota(linha, i + 1)), 'dica');
  }
  function peca() {
    const l = linha.lances[i]; falhas++; tropecos.add(i);
    mesa.tab.citar([l.uci.slice(0, 2)], []);
    quadro('É esta peça', 'Para onde ela vai? Pense no que ela passa a atacar ou defender.', 'dica', SO_LANCE);
  }
  function jogar(m) {
    const l = linha.lances[i], uci = m.from + m.to + (m.promotion || ''); if (!l || !meu(i)) return;
    if (uci !== l.uci) {
      mesa.tab.errar(m.to); seguidas++;
      if (seguidas >= 2) return dica();
      falhas++; tropecos.add(i);
      const san = propria && new Chess(linha.pos[i].fen).move(m).san, antes = propria && linha.sans.slice(0, i).join(' ');
      const outra = propria ? minhas().find(x => x !== linha && x.lado === linha.lado && x.sans[i] === san && x.sans.slice(0, i).join(' ') === antes)
        : a.linhas.find(x => x !== linha && x.lances[i]?.uci === uci && x.h[i] === linha.h[i]);
      return quadro('Não é esse', outra ? `Esse lance pertence a outra linha ${propria ? 'sua' : 'desta aula'}: ${texto(outra.nome)}. Procure o desta.`
        : 'Pense no plano da abertura e tente de novo. No próximo erro eu mostro o lance.', 'erro', DICA);
    }
    i++; feitosAqui++; por(); mesa.tab.livre = false;
    if (prefs.rapido) { quadro(`${lance(l.san)}, certo`, texto(nota(linha, i)) + suaNota(linha.pos[i].fen), 'certo'); timer = setTimeout(vez, 650); return; }
    quadro(`${lance(l.san)}, certo`, texto(nota(linha, i)) + suaNota(linha.pos[i].fen), 'certo', '<button class="bt forte" data-segue>Continuar</button>');
    mesa.painel.querySelector('[data-segue]').focus({ preventScroll: true });
  }
  function fim() {
    const limpa = !falhas, dias = concluir(idLinha(a, linha), limpa), prox = propria ? null : a.linhas[+idx + 1];
    const rep = modo === 'repertorio', fila = rep ? paraTreinar().filter(l => l !== linha) : [];
    const restam = pendencias().linhas.filter(l => l !== linha), rev = restam[0];
    por(); mesa.tab.livre = false; pintarRoteiro(); setTimeout(() => { if (vivo) tocar('certo'); }, 220);
    const seguir = rep ? `<a class="bt ${limpa ? 'forte' : ''}" href="${fila.length ? `${rota('treino', fila[0])}/repertorio` : '#/repertorio'}">${fila.length ? `Próxima do repertório (${fila.length === 1 ? 'falta 1' : `faltam ${fila.length}`})` : 'Repertório em dia'}</a>`
      : rev ? `<a class="bt ${limpa ? 'forte' : ''}" href="${rota('treino', rev)}">Próxima revisão (${restam.length === 1 ? 'falta 1' : `faltam ${restam.length}`})</a>`
      : prox ? `<a class="bt ${limpa ? 'forte' : ''}" href="${rota('aula', prox)}">Estudar ${texto(prox.nome)}</a>` : `<a class="bt ${limpa ? 'forte' : ''}" href="#/">Escolher outra aula</a>`;
    quadro(limpa ? 'Linha completa, sem erros' : 'Linha completa',
      `${limpa ? '' : 'Você precisou de ajuda em alguns lances. '}Volte a ela ${emDias(dias)} para fixar na memória.${
        tropecos.size ? ` Lances que pediram ajuda: ${[...tropecos].sort((x, y) => x - y).map(k => `<a href="${rota('aula', linha)}/${k + 1}">${numero(k)} ${lance(linha.lances[k].san)}</a>`).join(', ')}.` : ''}`, 'certo',
      `${seguir}<button class="bt ${limpa ? '' : 'forte'}" data-de-novo>Repetir a linha</button><a class="bt" href="${rota('aula', linha)}">${propria ? 'Abrir no laboratório' : 'Rever explicações'}</a>`);
  }
  mesa.painel.onclick = e => {
    if (e.target.closest('[data-peca]')) peca();
    else if (e.target.closest('[data-dica]')) dica();
    else if (e.target.closest('[data-segue]')) vez();
    else if (e.target.closest('[data-de-novo]')) { clearTimeout(timer); i = falhas = 0; feitosAqui = 1; tropecos = new Set(); vez(); }
  };
  mesa.painel.onchange = e => { if (e.target.matches('[data-rapido]')) { salvarPref('rapido', e.target.checked); if (e.target.checked && mesa.painel.querySelector('[data-segue]')) vez(); } };
  quadro('Prepare-se', 'Você joga um lado e o app responde pelo outro.'); vez();
  return () => { vivo = false; clearTimeout(timer); mesa.fechar(); };
}

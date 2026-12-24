import { aulas, nota } from '../livro.js';
import { Mesa } from './mesa.js';
import { roteiro } from './aula.js';
import { rota } from './catalogo.js';
import { lance, texto, numero } from '../notacao.js';
import { idLinha, concluir, prefs, salvarPref, emDias } from '../progresso.js';
import { pendencias } from './catalogo.js';
import { paraTreinar } from '../repertorio.js';
import { suaNota } from './anotacoes.js';
import { tocar } from '../som.js';

// modo 'repertorio': ao terminar, segue para a próxima linha do seu repertório.
export function telaTreino(el, id, idx, modo) {
  const a = aulas.find(x => x.id === id), linha = a?.linhas[+idx]; if (!linha) { location.hash = '#/'; return; }
  const n = linha.lances.length, meu = k => (k % 2 === 0) === (linha.lado === 'w');
  const total = linha.lances.filter((_, k) => meu(k)).length;
  let i = 0, falhas = 0, seguidas = 0, vivo = true, timer, tropecos = new Set();
  const mesa = new Mesa(el, { orient: linha.lado, motor: false, aoJogar: jogar });
  mesa.roteiro.innerHTML = roteiro(a, +idx, 'treino');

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
    quadro(`Sua vez, de ${linha.lado === 'w' ? 'Brancas' : 'Negras'}`, i ? explicado(i) : 'Jogue o primeiro lance da linha.', '', DICA);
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
      const outra = a.linhas.find(x => x !== linha && x.lances[i]?.uci === uci && x.h[i] === linha.h[i]);
      return quadro('Não é esse', outra ? `Esse lance pertence a outra linha desta aula: ${texto(outra.nome)}. Procure o desta.`
        : 'Pense no plano da abertura e tente de novo. No próximo erro eu mostro o lance.', 'erro', DICA);
    }
    i++; por(); mesa.tab.livre = false;
    if (prefs.rapido) { quadro(`${lance(l.san)}, certo`, texto(nota(linha, i)) + suaNota(linha.pos[i].fen), 'certo'); timer = setTimeout(vez, 650); return; }
    quadro(`${lance(l.san)}, certo`, texto(nota(linha, i)) + suaNota(linha.pos[i].fen), 'certo', '<button class="bt forte" data-segue>Continuar</button>');
    mesa.painel.querySelector('[data-segue]').focus({ preventScroll: true });
  }
  function fim() {
    const limpa = !falhas, dias = concluir(idLinha(a, linha), limpa), prox = a.linhas[+idx + 1];
    const rep = modo === 'repertorio', fila = rep ? paraTreinar().filter(l => l !== linha) : [];
    const restam = pendencias().linhas.filter(l => l !== linha), rev = restam[0];
    por(); mesa.tab.livre = false; mesa.roteiro.innerHTML = roteiro(a, +idx, 'treino'); setTimeout(() => { if (vivo) tocar('certo'); }, 220);
    const seguir = rep ? `<a class="bt ${limpa ? 'forte' : ''}" href="${fila.length ? `${rota('treino', fila[0])}/repertorio` : '#/repertorio'}">${fila.length ? `Próxima do repertório (${fila.length === 1 ? 'falta 1' : `faltam ${fila.length}`})` : 'Repertório em dia'}</a>`
      : rev ? `<a class="bt ${limpa ? 'forte' : ''}" href="${rota('treino', rev)}">Próxima revisão (${restam.length === 1 ? 'falta 1' : `faltam ${restam.length}`})</a>`
      : prox ? `<a class="bt ${limpa ? 'forte' : ''}" href="${rota('aula', prox)}">Estudar ${texto(prox.nome)}</a>` : `<a class="bt ${limpa ? 'forte' : ''}" href="#/">Escolher outra aula</a>`;
    quadro(limpa ? 'Linha completa, sem erros' : 'Linha completa',
      `${limpa ? '' : 'Você precisou de ajuda em alguns lances. '}Volte a ela ${emDias(dias)} para fixar na memória.${
        tropecos.size ? ` Lances que pediram ajuda: ${[...tropecos].sort((x, y) => x - y).map(k => `<a href="${rota('aula', linha)}/${k + 1}">${numero(k)} ${lance(linha.lances[k].san)}</a>`).join(', ')}.` : ''}`, 'certo',
      `${seguir}<button class="bt ${limpa ? '' : 'forte'}" data-de-novo>Repetir a linha</button><a class="bt" href="${rota('aula', linha)}">Rever explicações</a>`);
  }
  mesa.painel.onclick = e => {
    if (e.target.closest('[data-peca]')) peca();
    else if (e.target.closest('[data-dica]')) dica();
    else if (e.target.closest('[data-segue]')) vez();
    else if (e.target.closest('[data-de-novo]')) { i = falhas = 0; tropecos = new Set(); vez(); }
  };
  mesa.painel.onchange = e => { if (e.target.matches('[data-rapido]')) { salvarPref('rapido', e.target.checked); if (e.target.checked && mesa.painel.querySelector('[data-segue]')) vez(); } };
  quadro('Prepare-se', 'Você joga um lado e o app responde pelo outro.'); vez();
  return () => { vivo = false; clearTimeout(timer); mesa.fechar(); };
}

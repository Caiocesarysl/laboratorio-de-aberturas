import { aulas, nomes, totalLinhas, partidas, taticas, idTatica } from '../livro.js';
import { miniatura, animarMiniatura } from '../tabuleiro.js';
import { idLinha, vencida, dominada, registro, idPartida, situacao, ultimosDias, sequencia, prefs, noRepertorio } from '../progresso.js';
import { minhas } from '../minhas.js';
import { repertorio, focado, paraTreinar } from '../repertorio.js';
import { FINAIS, idFinal } from '../finais.mjs';
import { carregar, exercicios } from '../meujogo.js';
import { esc, texto, limpo } from '../notacao.js';
import { quadroUltimas } from './ultimas.js';
import { caixa, termos, combina, realcar } from '../busca.js';

const filtro = { lado: '', nivel: '', progresso: '', busca: '' };
// Uma linha sua não tem aula: o lugar dela é o laboratório.
export const rota = (tela, l) => l.chave ? (tela === 'aula' ? `#/explorar/minha:${l.chave}` : `#/${tela}/minhas/${l.chave}`) : `#/${tela}/${l.aula.id}/${l.aula.linhas.indexOf(l)}`;
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
// O que une as aberturas de cada grupo, em uma linha.
const GRUPOS = {
  'Jogos abertos': '1. e4 e5', 'Jogos semiabertos': '1. e4 e outra resposta das Negras', 'Gambitos': 'Material em troca de iniciativa',
  'Peão da dama': '1. d4 d5 e respostas próximas', 'Defesas índias': '1. d4 Nf6', 'Aberturas de flanco': '1. c4, 1. Nf3 ou 1. f4',
};
// Revisões que vencem hoje em todo o app: linhas das aulas (só as do repertório, se ele estiver em foco), partidas do
// adivinhe, exercícios do Meu Jogo, táticas e finais.
export function pendencias() {
  const dados = carregar(), foco = focado();
  return { linhas: [...minhas(), ...aulas.flatMap(a => a.linhas)].filter(l => vencida(idLinha(l.aula, l)) && (!foco || noRepertorio(idLinha(l.aula, l)))), taticas: taticas.filter(t => vencida(idTatica(t))), finais: FINAIS.filter(f => vencida(idFinal(f))), partidas: partidas.filter(p => vencida(idPartida(p))), exercicios: dados ? exercicios(dados).filter(x => vencida(x.id)) : [] };
}

// O estudo de hoje: o que revisar, ou por onde continuar, e a fileira dos últimos oito dias.
function quadroHoje(todas) {
  const p = pendencias(), estudou = [...todas, ...minhas()].some(l => registro(idLinha(l.aula, l)));
  const partes = [
    p.linhas.length && `<a href="${rota('treino', p.linhas[0])}">${plural(p.linhas.length, 'linha', 'linhas')}</a>`,
    p.partidas.length && `<a href="#/adivinhe/${p.partidas[0].id}">${plural(p.partidas.length, 'partida', 'partidas')}</a>`,
    p.exercicios.length && `<a href="#/exercicios">${plural(p.exercicios.length, 'exercício', 'exercícios')}</a>`,
    p.taticas.length && `<a href="#/taticas/hoje">${plural(p.taticas.length, 'golpe', 'golpes')}</a>`,
    p.finais.length && `<a href="#/finais/${p.finais[0].id}">${plural(p.finais.length, 'final', 'finais')}</a>`,
  ].filter(Boolean);
  let titulo, corpo, link, botao, figura;
  if (partes.length) {
    titulo = 'Para revisar hoje'; corpo = partes.length > 1 ? `${partes.slice(0, -1).join(', ')} e ${partes.at(-1)}` : partes[0]; botao = 'Revisar agora';
    if (p.linhas.length) { const l = p.linhas[0]; link = rota('treino', l); figura = miniatura(!l.chave && l.aula.linhas[0] === l ? l.aula.fen : l.pos.at(-1).fen, l.lado); corpo += `<br><small>Começa por ${esc(l.aula.nome)}: ${texto(l.nome)}</small>`; }
    else if (p.exercicios.length) { const e = p.exercicios[0]; link = '#/exercicios'; figura = miniatura(e.fen, e.g.cor); }
    else if (p.taticas.length) { link = '#/taticas/hoje'; figura = miniatura(p.taticas[0].f, p.taticas[0].f.split(' ')[1] === 'w' ? 'b' : 'w'); }
    else if (p.finais.length) { const f = p.finais[0]; link = `#/finais/${f.id}`; figura = miniatura(f.fen, f.lado); corpo += `<br><small>${f.nome}</small>`; }
    else { const x = p.partidas[0]; link = `#/adivinhe/${x.id}`; figura = miniatura(x.fim, x.lado); corpo += `<br><small>${esc(x.titulo)}</small>`; }
  } else {
    // Nada vencido: continua na aula aberta por último, na primeira linha ainda sem treino.
    // Com repertório em foco, a próxima linha sai dele.
    const a = aulas.find(x => x.id === prefs.ultimo?.a), falta = (focado() && paraTreinar()[0]) || a?.linhas.find(l => !registro(idLinha(a, l))) || (estudou && todas.find(l => !registro(idLinha(l.aula, l)))) || null;
    if (falta) {
      titulo = estudou ? 'Revisões em dia' : 'Continue de onde parou'; corpo = `Próxima linha: <b>${texto(falta.nome)}</b><br><small>${esc(falta.aula.nome)}</small>`;
      link = rota(falta.chave ? 'treino' : 'aula', falta); botao = 'Continuar'; figura = miniatura(falta.pos.at(-1).fen, falta.lado);
    } else if (estudou) { titulo = 'Revisões em dia'; corpo = 'Você já passou por todas as linhas. Jogue uma partida para pôr em prática.'; link = '#/jogar'; botao = 'Jogar'; figura = miniatura(aulas[0].fen, 'w'); }
    else { titulo = 'Primeira vez aqui?'; corpo = 'A Italiana é o melhor começo: poucos lances, ideias claras.'; link = '#/aula/italiana'; botao = 'Começar pela Italiana'; figura = miniatura(aulas.find(x => x.id === 'italiana').fen, 'w'); }
  }
  const dias = ultimosDias(8), n = sequencia();
  const casas = dias.map((d, i) => { const t = new Date(d.t); return `<i class="${d.feitas ? 'estudou' : ''}" title="${i === 7 ? 'Hoje' : t.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}: ${d.feitas ? plural(d.feitas, 'estudo concluído', 'estudos concluídos') : 'sem estudo'}"><b>${i === 7 ? 'hoje' : t.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')}</b></i>`; }).join('');
  return `<section class="hoje" aria-label="Estudo de hoje"><a href="${link}" class="hoje-figura" tabindex="-1" aria-hidden="true">${figura}</a>
    <div class="hoje-texto"><h2>${titulo}</h2><p>${corpo}</p><a class="bt forte" href="${link}">${botao}</a></div>
    <div class="semana"><div class="dias" role="img" aria-label="Últimos oito dias: ${dias.filter(d => d.feitas).length} com estudo">${casas}</div><p>${n > 1 ? `${n} dias seguidos` : n ? 'Um dia de estudo. Volte amanhã para emendar' : 'Cada dia de estudo acende uma casa'}</p></div></section>`;
}

// Os outros treinos, além das aulas: cada um diz em que pé você está.
function outrosTreinos() {
  const rep = repertorio(), feitas = taticas.filter(t => registro(idTatica(t))).length, fin = FINAIS.filter(f => registro(idFinal(f))?.etapa).length;
  const it = [
    ['#/repertorio', 'Meu repertório', rep.length ? `${plural(rep.length, 'linha', 'linhas')}: ${rep.filter(l => l.lado === 'w').length} de Brancas, ${rep.filter(l => l.lado === 'b').length} de Negras` : 'Escolha, monte ou importe as linhas que você joga e treine só elas'],
    ['#/taticas', 'Táticas das aberturas', feitas ? `${feitas} de ${taticas.length} golpes feitos` : `${taticas.length} golpes que nascem destas aberturas`],
    ['#/finais', 'Finais básicos', fin ? `${fin} de ${FINAIS.length} resolvidos` : `${FINAIS.length} posições para ganhar ou salvar`],
  ];
  return `<nav class="treinos" aria-label="Outros treinos">${it.map(([h, n, t]) => `<a href="${h}"><b>${n}</b><span>${t}</span></a>`).join('')}</nav>`;
}

export function catalogo(el) {
  const todas = aulas.flatMap(a => a.linhas), dom = todas.filter(l => dominada(idLinha(l.aula, l))).length;
  el.innerHTML = `<div class="catalogo"><header class="abre inicio"><div><h1>Escolha uma abertura e entenda cada lance</h1>
      <p>${aulas.length} aulas guiadas com ${todas.length} linhas comentadas${dom ? `, ${dom} já ${dom === 1 ? 'dominada' : 'dominadas'} por você` : ''}. Além delas, o laboratório reconhece ${totalLinhas.toLocaleString('pt-BR')} variantes com nome.</p></div>
      ${quadroHoje(todas)}</header>
    <div class="alvo-ultimas"></div>
    ${outrosTreinos()}
    <form class="filtros" role="search">${caixa({ dica: 'Buscar abertura, variante ou código', rotulo: 'Buscar aula', valor: filtro.busca })}
      <select name="lado" aria-label="Cor"><option value="">Brancas e Negras</option><option value="w">Jogar de Brancas</option><option value="b">Jogar de Negras</option></select>
      <select name="nivel" aria-label="Nível"><option value="">Todos os níveis</option><option>Iniciante</option><option>Intermediário</option><option>Avançado</option></select>
      <select name="progresso" aria-label="Progresso"><option value="">Qualquer progresso</option><option value="repertorio">No meu repertório</option><option value="revisar">Para revisar hoje</option><option value="novas">Ainda não treinadas</option><option value="andamento">Em andamento</option><option value="dominadas">Dominadas</option></select></form>
    <p class="contagem fraco" aria-live="polite"></p>
    <div class="grupos"></div></div>`;
  const f = el.querySelector('form'), alvo = el.querySelector('.grupos'), cont = el.querySelector('.contagem');
  f.lado.value = filtro.lado; f.nivel.value = filtro.nivel; f.progresso.value = filtro.progresso; f.onsubmit = e => e.preventDefault();
  f.oninput = () => { filtro.lado = f.lado.value; filtro.nivel = f.nivel.value; filtro.progresso = f.progresso.value; filtro.busca = f.busca.value; listar(); };
  const passa = {
    repertorio: a => a.linhas.some(l => noRepertorio(idLinha(a, l))),
    revisar: a => a.linhas.some(l => vencida(idLinha(a, l))), novas: a => !a.linhas.some(l => registro(idLinha(a, l))),
    andamento: a => a.linhas.some(l => registro(idLinha(a, l))) && !a.linhas.every(l => dominada(idLinha(a, l))), dominadas: a => a.linhas.every(l => dominada(idLinha(a, l))),
  };
  function listar() {
    const ts = termos(filtro.busca), grupos = new Map(); let n = 0;
    for (const a of aulas) {
      if (filtro.lado && a.lado !== filtro.lado || filtro.nivel && a.nivel !== filtro.nivel || filtro.progresso && !passa[filtro.progresso](a)) continue;
      if (ts.length && !combina(limpo([a.nome, a.grupo, a.resumo, a.eco, ...a.linhas.map(l => limpoTexto(l.nome))].join(' ')), ts)) continue;
      n++; grupos.set(a.grupo, [...(grupos.get(a.grupo) || []), a]);
    }
    alvo.innerHTML = [...grupos].map(([n, as]) => `<section><h2>${n}${GRUPOS[n] ? ` <small>${texto(GRUPOS[n])}</small>` : ''}</h2><div class="grade">${as.map(a => cartao(a, ts)).join('')}</div></section>`).join('')
      || `<p class="vazio">Nenhuma aula com ${ts.length ? `“${esc(filtro.busca.trim())}”` : 'esses filtros'}. <a href="#/explorar">Procure no laboratório</a>, que tem ${nomes.length.toLocaleString('pt-BR')} nomes de aberturas.</p>`;
    const filtrado = ts.length || filtro.lado || filtro.nivel || filtro.progresso;
    cont.innerHTML = filtrado ? `${plural(n, 'aula', 'aulas')} de ${aulas.length} <button class="link" data-tudo>Limpar filtros</button>` : '';
  }
  cont.onclick = e => { if (e.target.closest('[data-tudo]')) { f.busca.value = f.lado.value = f.nivel.value = f.progresso.value = ''; f.oninput(); f.busca.focus({ preventScroll: true }); } };
  listar();
  const ultimas = () => quadroUltimas(el.querySelector('.alvo-ultimas')); ultimas(); addEventListener('partidas-novas', ultimas);
  const parar = animarCartoes(alvo, id => { const a = aulas.find(x => x.id === id), l = a.linhas[0]; return { pos: l.pos.slice(0, Math.min(l.pos.length - 1, 8) + 1), orient: a.lado }; });
  return () => { parar(); removeEventListener('partidas-novas', ultimas); };
}

// Com o mouse sobre um cartão, a miniatura joga os lances dele. Devolve a função que encerra a animação.
export function animarCartoes(alvo, dados) {
  let atual = null, parar = null, espera;
  const largar = () => { clearTimeout(espera); parar?.(); parar = atual = null; };
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return largar;
  alvo.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse') return; const c = e.target.closest('.aula'); if (c === atual) return;
    largar(); atual = c; if (!c) return;
    espera = setTimeout(() => { if (!c.isConnected) return; const { pos, orient } = dados(c.dataset.id); parar = animarMiniatura(c.querySelector('.mini'), pos, orient); }, 180);
  });
  alvo.addEventListener('pointerleave', largar);
  return largar;
}

function cartao(a, ts = []) {
  // A busca acertou o nome de uma linha, e não o da aula: diz qual.
  const achou = ts.length && !combina(limpo(a.nome), ts) ? a.linhas.map(l => limpoTexto(l.nome)).filter(x => combina(limpo(`${a.nome} ${x}`), ts)).slice(0, 2) : [];
  const n = a.linhas.filter(x => registro(idLinha(a, x))?.etapa > 0).length;
  const rep = a.linhas.filter(x => noRepertorio(idLinha(a, x))).length;
  const qtd = n ? `${n} de ${a.linhas.length} linhas treinadas` : plural(a.linhas.length, 'linha', 'linhas');
  // Uma casa por linha da aula: acende quando a linha é treinada e fica amarela quando é dominada.
  const fileira = a.linhas.map(l => { const id = idLinha(a, l), s = situacao(id); return `<i class="${vencida(id) ? 'rever' : dominada(id) ? 'dominada' : registro(id)?.etapa ? 'treinada' : ''}" title="${esc(limpoTexto(l.nome))}${s ? `: ${s}` : ''}"></i>`; }).join('');
  return `<a class="aula" data-id="${a.id}" href="#/aula/${a.id}">${miniatura(a.fen, a.lado)}<div><h3>${realcar(a.nome, ts)}</h3><p>${texto(a.resumo)}</p>${achou.length ? `<p class="achou">Tem ${achou.map(x => realcar(x, ts)).join(' e ')}</p>` : ''}<small>${a.lado === 'w' ? 'Brancas' : 'Negras'}, ${a.nivel.toLowerCase()}. ${qtd}${rep ? `, ${rep} no repertório` : ''}</small><span class="fileira" aria-hidden="true">${fileira}</span></div></a>`;
}
const limpoTexto = s => s.replace(/[[\]]/g, '');

// Tela Meu Jogo: importa as partidas do usuário e mostra onde ele sai das aulas e como vai em cada abertura.
import { aulas } from '../livro.js';
import { miniatura } from '../tabuleiro.js';
import { lance, numero, esc } from '../notacao.js';
import { carregar, guardar, guardarCabendo, juntar, acrescentar, placar, apagar, importar, atualizarAnalise, resumo, ucisCompletos, procurarErros, exercicios, fase, ANALISE, idRota, REVISAO } from '../meujogo.js';
import { minhaAula, minhaLinha } from '../minhas.js';
import { repertorio } from '../repertorio.js';
import { quadroLacunas, porLinha } from './lacunas.js';
import { Analista } from '../analista.js';
import { registro, vencida, dominada, salvarPref } from '../progresso.js';

const SITE = { lichess: 'Lichess', chesscom: 'Chess.com' };
const RITMOS = { bullet: 'Bullet', blitz: 'Blitz', rapida: 'Rápida', classica: 'Clássica', correspondencia: 'Por correspondência' };
const filtro = { ritmo: '', cor: '' };
// Análise com o Stockfish em andamento (sobrevive a redesenhos da tela).
const lote = { rodando: false, parar: false, texto: '' };
const pct = p => `${p.pct}%`;
const vED = p => `${p.v}V ${p.e}E ${p.d}D`;
const sequencia = (sans, k) => sans.slice(0, k).map((s, i) => `${i % 2 ? '' : `${numero(i)} `}${lance(s)}`).join(' ');
const sua = r => r?.a === minhaAula.id;
const linkAula = r => !r ? '' : sua(r) ? `#/explorar/minha:${r.l}/${r.i}` : `#/aula/${r.a}/${r.l}/${r.i}`;
const nomeAula = r => { if (sua(r)) return minhaLinha(r.l)?.nome || 'Minha linha'; const a = r && aulas.find(x => x.id === r.a); return a ? `${a.nome}: ${a.linhas[r.l]?.nome || ''}` : ''; };

export function telaMeuJogo(el) {
  let dados = carregar();
  if (dados && atualizarAnalise(dados)) guardar(dados);
  dados ? painel() : formulario();
  // A busca automática trouxe partidas com esta tela aberta: entram aqui também, sem parar a análise em andamento.
  const chegaram = e => { if (!dados || !el.querySelector('.secao-erros')) return; const n = acrescentar(dados, e.detail); if (!n) return; guardarCabendo(dados); painel(); el.querySelector('.recado').textContent = `${n} ${n === 1 ? 'partida nova chegou' : 'partidas novas chegaram'}.`; };
  addEventListener('partidas-novas', chegaram);
  return () => { lote.parar = true; el.onclick = null; removeEventListener('partidas-novas', chegaram); };

  function formulario(erro = '', anterior = {}) {
    el.innerHTML = `<div class="catalogo meujogo"><header class="abre"><div><h1>Compare o que você estudou com o que você joga</h1>
      <p>Importe suas partidas do Lichess ou do Chess.com. O app mostra em que lance você sai das linhas das aulas, onde os adversários tiram você da teoria e como você vai em cada abertura.</p></div></header>
      <form class="importar"><fieldset><legend>Onde você joga</legend>
        <label><input type="radio" name="site" value="lichess" checked> Lichess</label><label><input type="radio" name="site" value="chesscom"> Chess.com</label></fieldset>
        <label>Seu nome de usuário <input name="usuario" required autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Como aparece no seu perfil" value="${esc(anterior.usuario || '')}"></label>
        <label>Quantas partidas recentes <select name="max"><option>100</option><option selected>200</option><option>500</option><option>1000</option></select></label>
        <button class="bt forte">Importar partidas</button>
        <p class="recado erro-texto" role="alert">${esc(erro)}</p>
        <p class="fraco">Só são lidas partidas públicas, sem senha e sem login. Elas ficam guardadas apenas neste aparelho e não são enviadas a nenhum outro lugar. Depois, ao abrir, o app busca sozinho as novas; dá para desligar em Ajustes.</p></form></div>`;
    const f = el.querySelector('form');
    if (anterior.site) f.site.value = anterior.site;
    f.onsubmit = async e => {
      e.preventDefault();
      const site = f.site.value, usuario = f.usuario.value, max = +f.max.value, bt = f.querySelector('button'), aviso = f.querySelector('.recado');
      bt.disabled = true; aviso.className = 'recado'; aviso.textContent = `Buscando suas partidas no ${SITE[site]}…`;
      try {
        dados = await importar(site, usuario, max, n => { aviso.textContent = `Buscando suas partidas no ${SITE[site]}… ${n} lidas`; });
        if (!guardar(dados)) aviso.textContent = 'As partidas foram lidas, mas não couberam no armazenamento deste navegador. Tente com menos partidas.';
        filtro.ritmo = filtro.cor = ''; painel();
      } catch (x) {
        formulario(x.name === 'TypeError' ? `Não foi possível falar com o ${SITE[site]}. Confira a internet e tente de novo.` : x.message, { site, usuario });
      }
    };
  }

  function painel() {
    const ritmos = [...new Set(dados.partidas.map(g => g.ritmo))].filter(r => RITMOS[r]);
    const lista = dados.partidas.filter(g => (!filtro.ritmo || g.ritmo === filtro.ritmo) && (!filtro.cor || g.cor === filtro.cor));
    const r = resumo(lista), datas = dados.partidas.map(g => g.data);
    const data = t => new Date(t).toLocaleDateString('pt-BR');
    el.innerHTML = `<div class="catalogo meujogo"><header class="abre"><div><h1>Meu jogo</h1>
      <p>${dados.partidas.length} partidas de <b>${esc(dados.usuario)}</b> no ${SITE[dados.site]}, de ${data(Math.min(...datas))} a ${data(Math.max(...datas))}.</p></div>
      <div class="retomar"><button class="bt" data-atualizar>Atualizar</button><button class="bt" data-trocar>Trocar de conta</button><button class="bt" data-apagar>Apagar dados</button></div></header>
      <form class="filtros"><select name="ritmo" aria-label="Ritmo"><option value="">Todos os ritmos</option>${ritmos.map(x => `<option value="${x}">${RITMOS[x]}</option>`).join('')}</select>
        <select name="cor" aria-label="Cor"><option value="">Brancas e Negras</option><option value="w">Só de Brancas</option><option value="b">Só de Negras</option></select></form>
      <p class="recado" role="status"></p><div class="secao-erros"></div>
      ${lista.length ? evolucao(lista) + conteudo(lista, r) : '<p class="vazio">Nenhuma partida com esses filtros.</p>'}</div>`;
    const f = el.querySelector('form'); f.ritmo.value = filtro.ritmo; f.cor.value = filtro.cor;
    f.oninput = () => { filtro.ritmo = f.ritmo.value; filtro.cor = f.cor.value; painel(); };
    el.querySelector('[data-trocar]').onclick = () => formulario('', { site: dados.site });
    el.querySelector('[data-apagar]').onclick = () => { if (confirm('Apagar as partidas importadas deste aparelho? Você pode importar de novo depois.')) { apagar(); dados = null; formulario(); } };
    el.querySelector('[data-atualizar]').onclick = async e => {
      const bt = e.target, aviso = el.querySelector('.recado'); bt.disabled = true; aviso.textContent = 'Buscando partidas novas…';
      lote.parar = true;
      try {
        const novo = await importar(dados.site, dados.usuario, dados.max || 200, n => { aviso.textContent = `Buscando partidas novas… ${n} lidas`; });
        const novas = juntar(dados, novo); dados = novo;
        const coube = guardarCabendo(dados); painel();
        el.querySelector('.recado').textContent = !coube ? 'As partidas foram lidas, mas não couberam no armazenamento deste navegador.' : novas ? `${novas} ${novas === 1 ? 'partida nova' : 'partidas novas'}.` : 'Nenhuma partida nova desde a última vez.';
      }
      catch (x) { aviso.textContent = x.name === 'TypeError' ? 'Sem conexão com o site agora. Os dados antigos continuam aqui.' : x.message; bt.disabled = false; }
    };
    el.onclick = e => {
      if (porLinha(e)) { painel(); el.querySelector('.recado').textContent = 'Linha no repertório. A lista já foi refeita.'; return; }
      const c = e.target.closest('[data-contra]'); if (c) { salvarPref('abre', 'adv'); location.hash = `#/jogar/inicio/${c.dataset.contra}`; return; }
      const a = e.target.closest('[data-analisar]'); if (a) return analisarLote(+a.dataset.analisar);
      if (e.target.closest('[data-parar]')) { lote.parar = true; lote.texto = 'Parando depois desta posição…'; return pintarErros(); }
      const b = e.target.closest('[data-jogo]'); if (!b) return;
      const g = dados.partidas.find(x => x.id === b.dataset.jogo); if (g) location.hash = `#/explorar/${ucisCompletos(g).join('-')}`;
    };
    ligarGrafico(el.querySelector('.grafico'), lista);
    pintarErros();
  }

  function pintarErros() {
    const alvo = el.querySelector('.secao-erros'); if (!alvo || !dados) return;
    const total = dados.partidas.length, feitas = dados.partidas.filter(g => g.e?.v === ANALISE).length, resta = total - feitas;
    const ex = exercicios(dados), hoje = ex.filter(x => vencida(x.id) || !registro(x.id)).length, graves = ex.filter(x => x.grave).length;
    const fases = {}; ex.forEach(x => { fases[fase(x.k)] = (fases[fase(x.k)] || 0) + 1; });
    const pior = Object.entries(fases).sort((a, b) => b[1] - a[1])[0];
    const botoes = lote.rodando ? '<button class="bt" data-parar>Parar a análise</button>'
      : resta ? `<button class="bt ${hoje ? '' : 'forte'}" data-analisar="20">Analisar mais ${Math.min(20, resta)} ${Math.min(20, resta) === 1 ? 'partida' : 'partidas'}</button>${resta > 20 ? `<button class="bt" data-analisar="${resta}">Analisar todas (${resta})</button>` : ''}`
        : '<span class="fraco">Todas as partidas importadas já foram analisadas.</span>';
    alvo.innerHTML = `<section class="bloco"><h2>Seus erros viram exercícios</h2>
      <p class="fraco">O Stockfish revisa suas partidas, das mais recentes para as mais antigas, e marca os lances em que sua chance de vitória caiu 10 pontos ou mais. Cada um vira um exercício: você volta à posição e procura o lance certo. Ele retorna para revisão em 1, 3, 7, 16 e 35 dias.</p>
      <div class="numeros"><div class="numero"><b>${feitas}</b><span>de ${total} partidas analisadas</span><small>Cerca de um segundo por partida</small></div>
        <div class="numero"><b>${ex.length}</b><span>${ex.length === 1 ? 'exercício' : 'exercícios'}</span><small>${graves} ${graves === 1 ? 'de erro grave' : 'de erros graves'}</small></div>
        <div class="numero"><b>${hoje}</b><span>para fazer hoje</span><small>${(k => `${k} já ${k === 1 ? 'dominado' : 'dominados'}`)(ex.filter(x => dominada(x.id)).length)}</small></div>
        ${pior ? `<div class="numero"><b>${pior[0]}</b><span>é onde você mais erra</span><small>${pior[1]} de ${ex.length} erros</small></div>` : ''}</div>
      <p class="progresso-analise" role="status">${esc(lote.texto)}</p>
      <div class="acoes">${hoje ? `<a class="bt forte" href="#/exercicios">Resolver ${hoje} ${hoje === 1 ? 'exercício' : 'exercícios'}</a>` : ''}${botoes}</div></section>`;
  }

  async function analisarLote(qtd) {
    if (lote.rodando) return;
    const d = dados, alvo = d.partidas.filter(g => g.e?.v !== ANALISE).slice(0, qtd);
    lote.rodando = true; lote.parar = false; lote.texto = 'Ligando o Stockfish…'; pintarErros();
    const an = new Analista(); let feitas = 0, novos = 0;
    try {
      for (const g of alvo) {
        const r = await procurarErros(g, an, (i, n) => {
          lote.texto = `Analisando a partida ${feitas + 1} de ${alvo.length}, contra ${g.adv}: posição ${i} de ${n}`;
          const p = el.querySelector('.progresso-analise'); if (p) p.textContent = lote.texto;
        }, () => lote.parar || dados !== d);
        if (!r) break;
        g.e = r; feitas++; novos += r.erros.length; guardar(d); pintarErros();
      }
    } finally { an.fechar(); lote.rodando = false; }
    lote.texto = `${feitas < alvo.length ? 'Análise interrompida' : 'Pronto'}: ${feitas} ${feitas === 1 ? 'partida analisada' : 'partidas analisadas'}, ${novos} ${novos === 1 ? 'erro encontrado' : 'erros encontrados'}.`;
    pintarErros();
  }
}

// ---------- Evolução do rating ----------
// Uma linha só, do ritmo escolhido no filtro ou do mais jogado, porque cada ritmo tem o seu rating.
function serieRating(lista) {
  const por = new Map(); for (const g of lista) if (Number.isFinite(g.elo)) por.set(g.ritmo, [...(por.get(g.ritmo) || []), g]);
  const [ritmo, v] = [...por].sort((a, b) => b[1].length - a[1].length)[0] || [];
  if (!v || v.length < 5) return null;
  const jogos = [...v].sort((a, b) => a.data - b.data), elos = jogos.map(g => g.elo), min = Math.min(...elos), max = Math.max(...elos);
  const passo = [10, 20, 25, 50, 100, 200, 250, 500, 1000].find(p => (max - min) / p <= 3.2) || 1000;
  const y0 = Math.floor((min - passo * .15) / passo) * passo, y1 = Math.max(y0 + passo, Math.ceil((max + passo * .15) / passo) * passo);
  const t0 = jogos[0].data, t1 = Math.max(jogos.at(-1).data, t0 + 1);
  return { ritmo, jogos, min, max, y0, y1, passo, x: g => (g.data - t0) / (t1 - t0) * 100, y: e => (1 - (e - y0) / (y1 - y0)) * 100 };
}
function evolucao(lista) {
  const s = serieRating(lista); if (!s) return '';
  const { jogos } = s, a = jogos[0], z = jogos.at(-1), dif = z.elo - a.elo, dia = t => new Date(t).toLocaleDateString('pt-BR');
  const ticks = []; for (let v = s.y0; v <= s.y1; v += s.passo) ticks.push(v);
  const meses = new Map(); for (const g of [...jogos].reverse()) { const k = new Date(g.data).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }); meses.set(k, [...(meses.get(k) || []), g]); }
  return `<section class="bloco evolucao"><h2>Seu rating em partidas ${{ bullet: 'bullet', blitz: 'blitz', rapida: 'rápidas', classica: 'clássicas', correspondencia: 'por correspondência' }[s.ritmo] || esc(s.ritmo)}</h2>
    <p class="fraco">De ${a.elo} em ${dia(a.data)} para ${z.elo} em ${dia(z.data)}${dif ? `: ${Math.abs(dif)} pontos ${dif > 0 ? 'a mais' : 'a menos'}` : ''}. O ponto mais alto foi ${s.max}.</p>
    <div class="grafico" tabindex="0" role="img" aria-label="Linha do seu rating, de ${a.elo} a ${z.elo}. Use as setas para ler partida por partida.">
      ${ticks.map(v => `<span class="marca-y" style="top:${s.y(v)}%">${v}</span>`).join('')}
      <div class="area"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${ticks.map(v => `<line class="grade-y" x1="0" x2="100" y1="${s.y(v)}" y2="${s.y(v)}"/>`).join('')}
        <polyline points="${jogos.map(g => `${s.x(g).toFixed(2)},${s.y(g.elo).toFixed(2)}`).join(' ')}"/></svg>
        <i class="mira" hidden></i><i class="ponto" style="left:100%;top:${s.y(z.elo)}%"></i><div class="balao" hidden><b></b><span></span></div></div></div>
    <details><summary>Ver mês a mês</summary><table class="tabela"><thead><tr><th>Mês</th><th>Partidas</th><th>Resultado</th><th>Pontos</th><th>Rating no fim</th></tr></thead><tbody>${[...meses].map(([m, v]) => { const p = placar(v); return `<tr><td>${m}</td><td>${p.n}</td><td>${vED(p)}</td><td>${pct(p)}</td><td>${v[0].elo}</td></tr>`; }).join('')}</tbody></table></details></section>`;
}
// Mouse, dedo ou setas do teclado: a mira pula para a partida mais próxima e o balão mostra os números.
function ligarGrafico(g, lista) {
  const s = g && serieRating(lista); if (!s) return;
  const area = g.querySelector('.area'), mira = g.querySelector('.mira'), ponto = g.querySelector('.ponto'), balao = g.querySelector('.balao'), n = s.jogos.length; let k = n - 1;
  const mostrar = i => {
    k = Math.min(n - 1, Math.max(0, i)); const j = s.jogos[k], x = s.x(j), y = s.y(j.elo);
    mira.hidden = balao.hidden = false; mira.style.left = ponto.style.left = `${x}%`; ponto.style.top = `${y}%`;
    balao.firstChild.textContent = j.elo; balao.lastChild.textContent = `${new Date(j.data).toLocaleDateString('pt-BR')}, ${{ v: 'vitória', e: 'empate', d: 'derrota' }[j.res]} contra ${j.adv}`;
    balao.style.left = `${x}%`; balao.style.transform = `translateX(-${x}%)`; balao.classList.toggle('embaixo', y < 45);
  };
  const largar = () => { mira.hidden = balao.hidden = true; k = n - 1; ponto.style.left = '100%'; ponto.style.top = `${s.y(s.jogos[k].elo)}%`; };
  area.addEventListener('pointermove', e => { const r = area.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 100; let m = 0; s.jogos.forEach((j, i) => { if (Math.abs(s.x(j) - x) < Math.abs(s.x(s.jogos[m]) - x)) m = i; }); mostrar(m); });
  area.addEventListener('pointerleave', largar); g.addEventListener('blur', largar); g.addEventListener('focus', () => { if (g.matches(':focus-visible')) mostrar(k); });
  g.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); mostrar(k + d); } });
}

function conteudo(lista, r) {
  const temRepertorio = repertorio().length > 0;
  const sans = g => g.sans.split(' ');
  const cartaoPlacar = (titulo, p) => `<div class="numero"><b>${p.n ? pct(p) : '–'}</b><span>${titulo}</span><small>${p.n} partidas, ${vED(p)}</small></div>`;
  const jogos = v => `<details><summary>${v.length === 1 ? 'Ver a partida' : `Ver as ${v.length} partidas`}</summary><ul class="jogos">${v.slice(0, 30).map(linhaJogo).join('')}</ul></details>`;

  // Selo: só com 3+ partidas o resultado diz alguma coisa.
  const selo = p => p.n < 3 ? '' : p.pct < 45 ? ' <span class="selo alerta">Merece revisão</span>' : p.pct >= 65 ? ' <span class="selo bom">Está funcionando</span>' : '';
  const ou = v => v.length < 2 ? v.join('') : `${v.slice(0, -1).join(', ')} e ${v.at(-1)}`;
  const meus = r.meus.slice(0, 8).map(x => {
    const s = sans(x.jogos[0]), um = x.esperado.length === 1, ref = x.esperado[0].ref;
    const ensina = um
      ? `${sua(ref) ? 'No seu repertório o lance é' : 'A aula ensina'} <b>${lance(x.esperado[0].san)}</b> (${esc(nomeAula(ref))}).`
      : `${sua(ref) ? 'Seu repertório tem' : 'As aulas cobrem'} ${ou(x.esperado.map(e => `<a href="${linkAula(e.ref)}"><b>${lance(e.san)}</b></a>`))} nesta posição; o lance que você jogou ficou de fora.`;
    return `<article class="desvio">${miniatura(x.fen, x.cor)}<div>
      <h3>${numero(x.k)} ${lance(x.san)} <small>em ${x.jogos.length} ${x.jogos.length === 1 ? 'partida' : 'partidas'}</small>${selo(x.placar)}</h3>
      <p>${x.k ? `Depois de <b>${sequencia(s, x.k)}</b>` : 'Na posição inicial'}, você jogou <b>${lance(x.san)}</b>. ${ensina}</p>
      <p class="fraco">Seu resultado nessas partidas: ${pct(x.placar)} dos pontos (${vED(x.placar)}).</p>
      <div class="acoes">${um ? `<a class="bt" href="${linkAula(ref)}">${sua(ref) ? 'Ver a linha' : 'Ver na aula'}</a><a class="bt" href="#/treino/${ref.a}/${ref.l}">Treinar a linha</a>` : ''}
        <a class="bt" href="#/explorar/${x.jogos[0].d.u.split(' ').slice(0, x.k + 1).join('-')}/${x.cor}">Analisar seu lance no laboratório</a></div>${jogos(x.jogos)}</div></article>`;
  }).join('');

  const adv = r.adv.slice(0, 6).map(x => {
    const s = sans(x.jogos[0]);
    return `<article class="desvio">${miniatura(x.fen, x.cor)}<div>
      <h3>${numero(x.k)} ${lance(x.san)} <small>em ${x.jogos.length} ${x.jogos.length === 1 ? 'partida' : 'partidas'}</small>${selo(x.placar)}</h3>
      <p>${x.k ? `Depois de <b>${sequencia(s, x.k)}</b>` : 'Na posição inicial'}, o adversário jogou <b>${lance(x.san)}</b>, um lance que nem as aulas nem as suas linhas cobrem.</p>
      <p class="fraco">Seu resultado depois disso: ${pct(x.placar)} dos pontos (${vED(x.placar)}).</p>
      <div class="acoes"><a class="bt" href="#/explorar/${x.jogos[0].d.u.split(' ').slice(0, x.k + 1).join('-')}/${x.cor}">Preparar uma resposta</a><a class="bt" href="#/jogar/${x.jogos[0].d.u.split(' ').slice(0, x.k + 1).join('-')}/${x.cor}">Jogar a partir daqui</a></div>${jogos(x.jogos)}</div></article>`;
  }).join('');

  const tabela = (titulo, v) => v.length ? `<section><h3>${titulo}</h3><table class="tabela"><thead><tr><th>Abertura</th><th>Partidas</th><th>Resultado</th><th>Pontos</th><th>Aula</th></tr></thead><tbody>
    ${v.slice(0, 12).map(x => { const [a, l] = (x.aula || '').split('/'), au = a && aulas.find(y => y.id === a);
      return `<tr><td>${esc(x.nome)}</td><td>${x.jogos.length}</td><td>${vED(x.placar)}</td><td><span class="barra-pct"><i style="width:${x.placar.pct}%"></i></span>${pct(x.placar)}</td>
        <td>${au ? `<a href="#/aula/${a}/${l}">${esc(au.nome)}</a>` : '<span class="fraco">Sem aula</span>'}</td></tr>`; }).join('')}</tbody></table></section>` : '';

  return `<div class="numeros">${cartaoPlacar('dos pontos no geral', r.geral)}${cartaoPlacar('de Brancas', r.brancas)}${cartaoPlacar('de Negras', r.negras)}
      <div class="numero"><b>${(r.teoriaMedia / 2).toFixed(1).replace('.', ',')}</b><span>lances seguindo as aulas, em média</span><small>antes de alguém sair da linha</small></div></div>
    <section class="bloco"><h2>Onde você sai das aulas</h2>
      <p class="fraco">Posições cobertas pelas aulas ou pelas suas linhas em que você jogou outro lance. Quando as duas cobrem a posição, vale a sua linha. Nem todo desvio é erro, mas os que se repetem e dão resultado ruim merecem revisão.</p>
      ${meus || '<p class="nota">Nas partidas importadas, você seguiu as aulas sempre que elas cobriam a posição.</p>'}</section>
    ${temRepertorio ? quadroLacunas(lista, { jogos }) : `<section class="bloco"><h2>Onde os adversários tiram você da teoria</h2>
      <p class="fraco">Lances dos adversários que nem as aulas nem as suas linhas cobrem. Em Preparar uma resposta, ligue a Análise, jogue o seu lance no tabuleiro e salve no repertório: ele entra no treino e sai desta lista.</p>
      ${adv || '<p class="nota">Nenhum adversário saiu das aulas antes de você nessas partidas.</p>'}</section>`}
    <section class="bloco"><h2>Treine contra os seus adversários</h2>
      <div class="contra"><p>O computador abre com os lances que mais jogaram contra você, na mesma proporção das suas partidas.</p><div class="acoes">${r.brancas.n ? '<button class="bt" data-contra="w">Treinar de Brancas</button>' : ''}${r.negras.n ? '<button class="bt" data-contra="b">Treinar de Negras</button>' : ''}</div></div>
    </section>
    <section class="bloco"><h2>Suas aberturas</h2>${tabela('Com as Brancas', r.abB)}${tabela('Com as Negras', r.abN)}</section>
    <section class="bloco"><h2>Partidas recentes</h2><ul class="jogos">${lista.slice(0, 20).map(linhaJogo).join('')}</ul></section>`;
}

function linhaJogo(g) {
  const res = { v: 'Vitória', e: 'Empate', d: 'Derrota' }[g.res];
  return `<li><span class="res ${g.res}">${res}</span> <span>${g.cor === 'w' ? 'Brancas' : 'Negras'} contra ${esc(g.adv)}${g.eloAdv ? ` (${g.eloAdv})` : ''}</span>
    <small>${new Date(g.data).toLocaleDateString('pt-BR')}, ${RITMOS[g.ritmo] || ''}${g.d.ab ? `, ${esc(g.d.ab[1])}` : ''}</small>
    <span class="links"><a href="#/revisao/meu/${idRota(g.id)}">${g.rv?.v === REVISAO ? `Revisão (${String(g.rv.precisao[g.cor] ?? '–').replace('.', ',')})` : 'Revisar'}</a><button class="link" data-jogo="${esc(g.id)}">Rever no laboratório</button><a href="${esc(g.url)}" target="_blank" rel="noopener">Abrir no site</a></span></li>`;
}

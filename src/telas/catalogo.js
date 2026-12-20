import { aulas, nomes, totalLinhas } from '../livro.js';
import { miniatura } from '../tabuleiro.js';
import { idLinha, vencida, dominada, registro } from '../progresso.js';
import { esc, texto, limpo } from '../notacao.js';

const filtro = { lado: '', nivel: '', busca: '' };
export const rota = (tela, l) => `#/${tela}/${l.aula.id}/${l.aula.linhas.indexOf(l)}`;

export function catalogo(el) {
  const todas = aulas.flatMap(a => a.linhas), id = l => idLinha(l.aula, l);
  const rev = todas.filter(l => vencida(id(l))), dom = todas.filter(l => dominada(id(l))).length;
  const retomar = todas.some(l => registro(id(l)))
    ? `<p><b>${rev.length ? `${rev.length} ${rev.length === 1 ? 'linha' : 'linhas'} para revisar hoje` : 'Nada para revisar hoje'}</b><br>${dom} de ${todas.length} linhas dominadas</p>${rev.length ? `<a class="bt forte" href="${rota('treino', rev[0])}">Revisar agora</a>` : ''}`
    : `<p><b>Primeira vez aqui?</b><br>A Italiana é o melhor começo.</p><a class="bt forte" href="#/aula/italiana">Começar pela Italiana</a>`;
  el.innerHTML = `<div class="catalogo"><header class="abre"><div><h1>Escolha uma abertura e entenda cada lance</h1>
      <p>${aulas.length} aulas guiadas com ${todas.length} linhas comentadas. Além delas, o laboratório reconhece ${totalLinhas.toLocaleString('pt-BR')} variantes com nome.</p></div>
      <div class="retomar">${retomar}</div></header>
    <form class="filtros" role="search"><input type="search" name="busca" placeholder="Buscar aula, variante ou gambito" aria-label="Buscar aula" value="${esc(filtro.busca)}">
      <select name="lado" aria-label="Cor"><option value="">Brancas e Negras</option><option value="w">Jogar de Brancas</option><option value="b">Jogar de Negras</option></select>
      <select name="nivel" aria-label="Nível"><option value="">Todos os níveis</option><option>Iniciante</option><option>Intermediário</option><option>Avançado</option></select></form>
    <div class="grupos"></div></div>`;
  const f = el.querySelector('form'), alvo = el.querySelector('.grupos');
  f.lado.value = filtro.lado; f.nivel.value = filtro.nivel; f.onsubmit = e => e.preventDefault();
  f.oninput = () => { filtro.lado = f.lado.value; filtro.nivel = f.nivel.value; filtro.busca = f.busca.value; listar(); };
  function listar() {
    const b = limpo(filtro.busca.trim()), grupos = new Map();
    for (const a of aulas) {
      if (filtro.lado && a.lado !== filtro.lado || filtro.nivel && a.nivel !== filtro.nivel) continue;
      if (b && !limpo([a.nome, a.resumo, a.eco, ...a.linhas.map(l => l.nome)].join(' ')).includes(b)) continue;
      grupos.set(a.grupo, [...(grupos.get(a.grupo) || []), a]);
    }
    alvo.innerHTML = [...grupos].map(([n, as]) => `<section><h2>${n}</h2><div class="grade">${as.map(cartao).join('')}</div></section>`).join('')
      || `<p class="vazio">Nenhuma aula com esses filtros. <a href="#/explorar">Procure no laboratório</a>, que tem ${nomes.length.toLocaleString('pt-BR')} nomes de aberturas.</p>`;
  }
  listar();
}

function cartao(a) {
  const l = a.linhas[0], n = a.linhas.filter(x => registro(idLinha(a, x))?.etapa > 0).length, i = Math.min(l.pos.length - 1, 8);
  const qtd = n ? `${n} de ${a.linhas.length} linhas treinadas` : `${a.linhas.length} ${a.linhas.length === 1 ? 'linha' : 'linhas'}`;
  return `<a class="aula" href="#/aula/${a.id}">${miniatura(l.pos[i].fen, a.lado)}<div><h3>${a.nome}</h3><p>${texto(a.resumo)}</p><small>${a.lado === 'w' ? 'Brancas' : 'Negras'}, ${a.nivel.toLowerCase()}. ${qtd}</small></div></a>`;
}

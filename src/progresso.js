const CHAVE = 'laboratorio-aberturas';
let d; try { d = JSON.parse(localStorage.getItem(CHAVE)); } catch { /* armazenamento indisponível */ }
d = { linhas: {}, prefs: {}, ...d };
export const prefs = { notacao: 'pt', motor: false, ...d.prefs };
const gravar = () => { try { localStorage.setItem(CHAVE, JSON.stringify({ linhas: d.linhas, prefs })); } catch { /* segue sem gravar */ } };
export const salvarPref = (k, v) => { prefs[k] = v; gravar(); };
const INTERVALOS = [1, 3, 7, 16, 35]; // dias até a próxima revisão
const DIA = 864e5, hoje = () => new Date().setHours(0, 0, 0, 0);
export const idLinha = (aula, linha) => `${aula.id}/${linha.nome}`;
export const registro = id => d.linhas[id];
export function concluir(id, limpa) {
  const r = d.linhas[id] || { etapa: 0 };
  r.etapa = limpa ? Math.min(r.etapa + 1, INTERVALOS.length) : Math.max(r.etapa - 1, 0);
  const dias = limpa ? INTERVALOS[r.etapa - 1] : 1;
  r.prox = new Date(hoje()).setDate(new Date(hoje()).getDate() + dias);
  d.linhas[id] = r; gravar(); return dias;
}
export const vencida = id => d.linhas[id] && d.linhas[id].prox < hoje() + DIA;
export const dominada = id => (d.linhas[id]?.etapa || 0) >= 3;
// Partidas históricas: guarda o melhor aproveitamento no "adivinhe o lance" (0 a 100).
export const idPartida = p => `partida/${p.id}`;
export function marcarPartida(id, pct) {
  const r = d.linhas[id] || { etapa: 0 }; r.melhor = Math.max(r.melhor || 0, pct); d.linhas[id] = r; gravar();
}

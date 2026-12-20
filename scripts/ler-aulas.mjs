// Lê aulas/*.txt, valida cada lance com chess.js e devolve objetos prontos para o app.
import fs from 'node:fs';
import { Chess } from 'chess.js';

const CAMPOS = ['resumo', 'ideia', 'brancas', 'negras', 'cuidado'];
const TIPOS = ['principal', 'variante', 'gambito', 'armadilha', 'modelo'];
export const chave = fen => fen.split(' ').slice(0, 4).join(' ');

export function lerAulas(pasta = 'aulas') {
  const erros = [], aulas = [];
  for (const arq of fs.readdirSync(pasta).filter(f => f.endsWith('.txt')).sort()) {
    let aula = null, linha = null;
    fs.readFileSync(`${pasta}/${arq}`, 'utf8').split(/\r?\n/).forEach((txt, i) => {
      const onde = `${arq}:${i + 1}`;
      if (!txt.trim()) return;
      if (txt.startsWith('# ')) {
        const [id, nome, eco, lado, grupo, nivel] = txt.slice(2).split('|').map(s => s.trim());
        if (!nivel) erros.push(`${onde} cabeçalho incompleto`);
        aula = { id, nome, eco, lado, grupo, nivel, linhas: [] }; aulas.push(aula); linha = null;
      } else if (txt.startsWith('== ')) {
        const [tipo, nome, lado] = txt.slice(3).split('|').map(s => s.trim());
        if (!TIPOS.includes(tipo)) erros.push(`${onde} tipo desconhecido: ${tipo}`);
        linha = { tipo, nome, lado: lado || aula.lado, lances: [] }; aula.linhas.push(linha);
      } else if (linha) {
        const jogo = new Chess();
        for (const l of linha.lances) jogo.move(l.san);
        for (const m of txt.matchAll(/\{([^}]*)\}|([^\s{}]+)/g)) {
          if (m[1] !== undefined) { linha.lances.at(-1).nota = m[1]; continue; }
          if (/^\d+\.+$/.test(m[2])) {
            if (+m[2].replace(/\./g, '') !== Math.floor(linha.lances.length / 2) + 1) erros.push(`${onde} numeração errada em ${m[2]}`);
            continue;
          }
          const [, san, sinal] = m[2].match(/^(.*?)([!?]*)$/);
          try { const r = jogo.move(san); linha.lances.push({ san: r.san, uci: r.lan, ...(sinal && { sinal }) });
            if (r.san !== san) erros.push(`${onde} "${linha.nome}": escrito ${san}, correto ${r.san}`); }
          catch { erros.push(`${onde} "${linha.nome}": lance ilegal ${m[2]}`); break; }
        }
      } else {
        const p = txt.indexOf(':'), campo = txt.slice(0, p);
        if (!CAMPOS.includes(campo)) return erros.push(`${onde} campo desconhecido: ${campo}`);
        const v = txt.slice(p + 1).trim();
        aula[campo] = campo === 'resumo' || campo === 'ideia' ? v : v.split('|').map(s => s.trim());
      }
    });
  }
  return { aulas, erros };
}

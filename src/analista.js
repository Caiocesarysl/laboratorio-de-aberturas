// Um Stockfish só para avaliar posições em lote (análise das partidas e correção dos exercícios),
// separado do motor do painel de análise. As avaliações entram numa fila e saem uma por vez.
import { Chess } from 'chess.js';
import { criarWorker } from './motor.js';

// Pontuação do ponto de vista de quem joga; mate vira um número grande.
export const cp = r => r.tipo === 'mate' ? (r.v > 0 ? 10000 - r.v : -10000 - r.v) : r.v;
// Chance de vitória (0 a 100), na mesma escala que o Lichess usa para classificar erros.
export const chance = c => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * c)) - 1);

export class Analista {
  constructor({ linhas = 1 } = {}) {
    this.w = criarWorker(); this.fila = Promise.resolve(); this.vivo = true; this.forca = 20;
    this.w.postMessage('uci'); this.w.postMessage('setoption name Hash value 16');
    if (linhas > 1) this.w.postMessage(`setoption name MultiPV value ${linhas}`);
    this.w.postMessage('isready');
  }
  // forca: Skill Level do Stockfish (0 a 20). Abaixo de 20 ele escolhe de propósito lances piores.
  avaliar(fen, prof = 10, forca = 20) {
    const p = this.fila.then(() => new Promise((ok, erro) => {
      if (!this.vivo) return erro(new Error('motor fechado'));
      const j = new Chess(fen);
      if (j.isCheckmate()) return ok({ tipo: 'mate', v: 0, pv: [], melhor: null });
      if (j.isGameOver()) return ok({ tipo: 'cp', v: 0, pv: [], melhor: null });
      let ult = null, seg = null;
      this.w.onmessage = e => {
        const s = String(e.data);
        if (s.startsWith('info') && s.includes(' pv ') && !/bound/.test(s)) {
          const m = s.match(/score (cp|mate) (-?\d+)/), i = +(s.match(/ multipv (\d+)/)?.[1] || 1);
          if (m) { const x = { tipo: m[1], v: +m[2], pv: s.split(' pv ')[1].trim().split(' ') }; if (i === 1) ult = x; else if (i === 2) seg = x; }
        } else if (s.startsWith('bestmove')) ok({ ...(ult || { tipo: 'cp', v: 0, pv: [] }), melhor: s.split(' ')[1], segundo: seg && { tipo: seg.tipo, v: seg.v, uci: seg.pv[0] } });
      };
      this.w.onerror = e => erro(e);
      if (forca !== this.forca) { this.w.postMessage(`setoption name Skill Level value ${forca}`); this.forca = forca; }
      this.w.postMessage(`position fen ${fen}`); this.w.postMessage(`go depth ${prof}`);
    }));
    this.fila = p.catch(() => {});
    return p;
  }
  fechar() { this.vivo = false; this.w.terminate(); }
}

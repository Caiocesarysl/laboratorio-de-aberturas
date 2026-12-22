// Finais básicos: as posições, o que se espera de você em cada uma e como saber se o lance manteve o resultado.
// As posições de partida foram conferidas na base exata de finais do Lichess (scripts/conferir-finais.mjs).
import { Chess } from 'chess.js';

// meta: 'mate' (dar mate), 'ganhar' (promover o peão ou ficar com material de mate) ou 'empate' (segurar por n lances).
// ideal: em quantos lances o mate sai com jogo perfeito dos dois lados.
export const FINAIS = [
  { id: 'mate-dama', grupo: 'Dar mate', nome: 'Rei e dama contra rei', nivel: 'Iniciante', lado: 'w', meta: 'mate', ideal: 7, fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1',
    resumo: 'O mate que você mais vai usar: quase todo peão promovido termina nele.',
    passos: ['Com a dama, prenda o rei numa caixa: deixe-a a um salto de cavalo dele e copie os passos do rei.', 'Quando ele chegar à borda, pare de mexer a dama e traga o seu rei.', 'Com os reis frente a frente, dê o mate na borda.'],
    cuidado: 'Com o rei preso no canto, um lance descuidado da dama deixa o adversário sem lances: é afogamento, e a partida empata.' },
  { id: 'mate-duas-torres', grupo: 'Dar mate', nome: 'Duas torres contra rei', nivel: 'Iniciante', lado: 'w', meta: 'mate', ideal: 5, fen: '8/8/8/4k3/8/8/8/R3K2R w - - 0 1',
    resumo: 'A escada: uma torre fecha uma fileira, a outra dá xeque na seguinte.',
    passos: ['Uma torre corta a fileira logo à frente do rei.', 'A outra dá xeque na fileira do rei e o empurra uma casa para trás.', 'Repita trocando as torres, até a última fileira.'],
    cuidado: 'Se o rei encostar numa torre, leve-a para o outro lado do tabuleiro, na mesma fileira, e só depois continue.' },
  { id: 'mate-torre', grupo: 'Dar mate', nome: 'Rei e torre contra rei', nivel: 'Iniciante', lado: 'w', meta: 'mate', ideal: 14, fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1',
    resumo: 'A torre sozinha não dá mate: ela corta o caminho, e o rei empurra.',
    passos: ['Corte o rei numa fileira ou coluna com a torre, a uma distância segura.', 'Aproxime o seu rei até ficarem frente a frente, com uma casa entre os dois.', 'Nessa hora, o xeque de torre obriga o rei a recuar. Repita até a borda.'],
    cuidado: 'Se os reis não estiverem frente a frente, não dê xeque: faça um lance de espera com a torre.' },
  { id: 'mate-bispos', grupo: 'Dar mate', nome: 'Dois bispos contra rei', nivel: 'Avançado', lado: 'w', meta: 'mate', ideal: 17, fen: '8/8/8/4k3/8/8/8/2B1KB2 w - - 0 1',
    resumo: 'Lado a lado, os bispos fazem um muro de duas diagonais que o rei não atravessa.',
    passos: ['Coloque os bispos lado a lado: juntos, eles fecham duas diagonais vizinhas.', 'Aproxime o rei e estreite o muro, uma diagonal de cada vez.', 'O mate só sai no canto: leve o rei adversário até lá, com o seu a um salto de cavalo do canto.'],
    cuidado: 'Perto do canto, confira se o rei adversário ainda tem um lance. Sem lances e sem xeque, é empate.' },

  { id: 'rei-na-sexta', grupo: 'Rei e peão', nome: 'Rei na sexta fileira', nivel: 'Iniciante', lado: 'w', meta: 'ganhar', fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1',
    resumo: 'Com o rei na sexta e à frente do peão, a vitória é certa, seja de quem for a vez.',
    passos: ['Vá com o rei para o lado do peão, sem sair da sexta fileira.', 'Seu rei toma conta da casa de promoção.', 'Só então avance o peão.'],
    cuidado: 'Recuar para a quinta fileira devolve a oposição ao adversário e entrega o empate.' },
  { id: 'ganhar-a-oposicao', grupo: 'Rei e peão', nome: 'Rei na frente do peão', nivel: 'Intermediário', lado: 'w', meta: 'ganhar', fen: '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1',
    resumo: 'O rei abre o caminho e o peão espera: é essa ordem que ganha.',
    passos: ['Suba com o rei antes do peão. Ele precisa chegar duas casas à frente dele.', 'Frente a frente com o outro rei, quem tem de jogar perde a oposição e cede passagem.', 'Guarde o lance de peão para a hora em que precisar passar a vez.'],
    cuidado: 'O lance natural do peão, logo no começo, já empata: ele gasta o tempo que faria falta depois.' },
  { id: 'passado-distante', grupo: 'Rei e peão', nome: 'Peão passado distante', nivel: 'Intermediário', lado: 'w', meta: 'ganhar', fen: '8/8/4k1p1/7p/P3K2P/6P1/8/8 w - - 0 1',
    resumo: 'O peão longe dos outros é uma isca: o rei adversário vai atrás dele, e o seu come o resto.',
    passos: ['Avance o peão da ala da dama para atrair o rei adversário.', 'Enquanto ele vai buscar o peão, leve o seu rei para a outra ala.', 'Coma os peões que ficaram sem defesa e promova.'],
    cuidado: 'Não fique defendendo a isca. Ela serve para ser entregue na hora certa.' },
  { id: 'ruptura', grupo: 'Rei e peão', nome: 'A ruptura dos três peões', nivel: 'Avançado', lado: 'w', meta: 'ganhar', fen: '8/ppp5/8/PPP5/8/7k/8/7K w - - 0 1',
    resumo: 'Três peões contra três, os reis longe: dois sacrifícios abrem a estrada para o terceiro.',
    passos: ['Avance o peão do meio e ofereça-o.', 'Conforme a captura, entregue também um dos peões das pontas.', 'O peão que sobrou corre sozinho.'],
    cuidado: 'Só o avanço do peão do meio funciona. Com os peões das pontas, quem ganha é o adversário.' },

  { id: 'lucena', grupo: 'Torres e damas', nome: 'Posição de Lucena', nivel: 'Avançado', lado: 'w', meta: 'ganhar', fen: '1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1',
    resumo: 'O final de torres mais importante de todos: a torre constrói uma ponte e protege o rei dos xeques.',
    passos: ['Dê xeque com a torre para afastar o rei adversário.', 'Leve a torre para a quarta fileira: é a ponte.', 'Saia com o rei. Quando vierem os xeques, a torre se põe na frente e o peão promove.'],
    cuidado: 'Sem a ponte, os xeques por trás não acabam nunca.' },
  { id: 'dama-contra-peao', grupo: 'Torres e damas', nome: 'Dama contra peão na sétima', nivel: 'Intermediário', lado: 'w', meta: 'ganhar', fen: '4Q3/8/8/8/8/8/3kp3/7K w - - 0 1',
    resumo: 'O peão está a um passo de virar dama, e mesmo assim as Brancas ganham.',
    passos: ['Aproxime a dama com xeques.', 'Force o rei a entrar na frente do próprio peão.', 'Aproveite esse tempo para trazer o seu rei um passo. Repita até ganhar o peão.'],
    cuidado: 'Um lance que não seja xeque nem prenda o peão deixa ele promover.' },

  { id: 'segurar-a-oposicao', grupo: 'Salvar o empate', nome: 'Defender com a oposição', nivel: 'Iniciante', lado: 'b', meta: 'empate', n: 10, fen: '4k3/8/8/4K3/4P3/8/8/8 b - - 0 1',
    resumo: 'Um peão a menos e ainda dá para empatar: basta ficar na frente do outro rei.',
    passos: ['Fique frente a frente com o rei branco, com uma casa entre os dois.', 'Quando precisar recuar, recue em linha reta, na coluna do peão.', 'Assim que ele avançar o rei, volte a ficar de frente.'],
    cuidado: 'Recuar na diagonal perde a oposição, e com ela a partida.' },
  { id: 'regra-do-quadrado', grupo: 'Salvar o empate', nome: 'A regra do quadrado', nivel: 'Iniciante', lado: 'b', meta: 'empate', n: 8, fen: '8/8/8/8/P4k2/8/8/7K b - - 0 1',
    resumo: 'Dá para saber se o rei alcança o peão sem contar lance por lance.',
    passos: ['Imagine um quadrado que vai do peão até a casa de promoção, com lados iguais.', 'Se o seu rei entrar nesse quadrado na sua vez, ele alcança o peão.', 'Ande na diagonal: é o caminho mais curto.'],
    cuidado: 'Perder um lance já deixa o rei fora do quadrado.' },
  { id: 'peao-da-torre', grupo: 'Salvar o empate', nome: 'Contra o peão da torre', nivel: 'Iniciante', lado: 'b', meta: 'empate', n: 10, fen: '8/8/8/2k5/P7/1K6/8/8 b - - 0 1',
    resumo: 'O peão das colunas da ponta é o pior de todos: chegar ao canto basta para empatar.',
    passos: ['Corra para a frente do peão ou para o canto de promoção.', 'Se o rei branco tomar o canto, prenda-o na coluna da ponta.', 'No canto, o adversário não consegue tirar você de lá: ou repete, ou afoga.'],
    cuidado: 'Ir atrás do outro rei, longe do canto, perde.' },
  { id: 'bispo-errado', grupo: 'Salvar o empate', nome: 'O bispo da cor errada', nivel: 'Intermediário', lado: 'b', meta: 'empate', n: 10, fen: '8/5k2/8/5K1P/8/3B4/8/8 b - - 0 1',
    resumo: 'Peão da torre e um bispo que não controla a casa de promoção: com um bispo a menos, você empata.',
    passos: ['Veja a cor da casa onde o peão promove. O bispo branco anda na outra cor.', 'Leve o rei para o canto de promoção.', 'Fique indo e voltando entre o canto e as casas ao lado.'],
    cuidado: 'Se o rei branco fechar o caminho até o canto, a partida está perdida.' },
  { id: 'philidor', grupo: 'Salvar o empate', nome: 'Defesa de Philidor', nivel: 'Avançado', lado: 'b', meta: 'empate', n: 12, fen: '4k3/7R/r7/3KP3/8/8/8/8 b - - 0 1',
    resumo: 'Torre contra torre e peão: a sexta fileira é o seu muro.',
    passos: ['Deixe a torre na sexta fileira. O rei branco não passa por ela.', 'Espere, andando com a torre de um lado para o outro nessa fileira.', 'Quando o peão chegar à sexta, vá com a torre para o fundo do tabuleiro e dê xeques por trás.'],
    cuidado: 'Trocar as torres ou prender a torre na última fileira perde.' },
  { id: 'peao-de-bispo-na-setima', grupo: 'Salvar o empate', nome: 'Peão de bispo contra a dama', nivel: 'Avançado', lado: 'b', meta: 'empate', n: 6, fen: '8/8/8/3K4/8/1Q6/2p5/1k6 b - - 0 1',
    resumo: 'A exceção que salva: com o peão do bispo na sétima, a dama não consegue ganhar.',
    passos: ['Em xeque, não proteja o peão: vá com o rei para o canto.', 'Se a dama comer o peão, você fica sem lances: é afogamento.', 'Se ela não comer, o peão ameaça promover de novo.'],
    cuidado: 'Ficar na frente do peão dá à dama o tempo de que ela precisa.' },
];
export const idFinal = f => `final/${f.id}`;

const pecas = fen => fen.split(' ')[0].replace(/[\d/]/g, '');
const outro = l => l === 'w' ? 'b' : 'w';
// Peças de um lado, sem o rei, em minúsculas.
const deLado = (fen, l) => [...pecas(fen)].filter(c => (l === 'w') === (c < 'a')).map(c => c.toLowerCase()).filter(c => c !== 'k');
export const soRei = (fen, l) => !deLado(fen, l).length;
export const daMate = (fen, l) => deLado(fen, l).some(c => c === 'q' || c === 'r');

// ---------- Rei e peão contra rei: resposta exata ----------
// Tabela com todas as posições, montada de trás para a frente no primeiro uso (cerca de um décimo de segundo).
// O peão é sempre branco e sobe; posições com peão preto são viradas antes da consulta.
let tabela;
const DIR = [-9, -8, -7, -1, 1, 7, 8, 9];
const perto = (a, b) => Math.max(Math.abs((a & 7) - (b & 7)), Math.abs((a >> 3) - (b >> 3)));
const vizinhas = Array.from({ length: 64 }, (_, s) => DIR.map(d => s + d).filter(t => t >= 0 && t < 64 && perto(s, t) === 1));
const ind = (vez, rb, rp, p) => ((vez * 64 + rb) * 64 + rp) * 64 + p; // vez: 0 Brancas, 1 Negras
function montar() {
  const t = new Uint8Array(2 * 64 ** 3); // 0 empate ou ainda sem resposta, 1 vitória das Brancas, 2 impossível
  const ataca = (p, c) => perto(p, c) === 1 && (c >> 3) === (p >> 3) + 1 && (c & 7) !== (p & 7);
  for (let rb = 0; rb < 64; rb++) for (let rp = 0; rp < 64; rp++) for (let p = 0; p < 64; p++) {
    const ruim = p < 8 || p > 55 || rb === rp || rb === p || rp === p || perto(rb, rp) === 1;
    if (ruim) { t[ind(0, rb, rp, p)] = t[ind(1, rb, rp, p)] = 2; continue; }
    if (ataca(p, rp)) t[ind(0, rb, rp, p)] = 2; // Negras em xeque na vez das Brancas não existe
  }
  for (let mudou = true; mudou;) {
    mudou = false;
    for (let p = 8; p < 56; p++) for (let rb = 0; rb < 64; rb++) for (let rp = 0; rp < 64; rp++) {
      const a = ind(0, rb, rp, p), b = ind(1, rb, rp, p);
      if (t[a] === 0) {
        let g = vizinhas[rb].some(c => c !== p && t[ind(1, c, rp, p)] === 1);
        const f = p + 8;
        if (!g && f !== rb && f !== rp) {
          if (f > 55) g = perto(rp, f) > 1 || perto(rb, f) === 1; // promove e a dama não é comida
          else g = t[ind(1, rb, rp, f)] === 1 || (p < 16 && f + 8 !== rb && f + 8 !== rp && t[ind(1, rb, rp, f + 8)] === 1);
        }
        if (g) { t[a] = 1; mudou = true; }
      }
      if (t[b] === 0) {
        let lances = 0, foge = false;
        for (const c of vizinhas[rp]) {
          if (perto(c, rb) <= 1 || ataca(p, c)) continue;
          lances++; if (c === p || t[ind(0, rb, c, p)] !== 1) { foge = true; break; }
        }
        if (lances && !foge) { t[b] = 1; mudou = true; } // sem lances: afogado, empate (mate não existe aqui)
      }
    }
  }
  return t;
}
// 'w', 'b' ou '=' numa posição de rei e peão contra rei; null se houver outras peças.
export function reiEPeao(fen) {
  const s = pecas(fen).toLowerCase(); if (s.length !== 3 || !s.includes('p')) return null;
  const c = {}; let y = 7, x = 0;
  for (const ch of fen.split(' ')[0]) { if (ch === '/') { y--; x = 0; } else if (+ch) x += +ch; else { c[ch] = y * 8 + x; x++; } }
  const preto = 'p' in c, v = q => preto ? q ^ 56 : q, vez = (fen.split(' ')[1] === 'w') !== preto ? 0 : 1;
  tabela ||= montar();
  return tabela[ind(vez, v(preto ? c.k : c.K), v(preto ? c.K : c.k), v(preto ? c.p : c.P))] === 1 ? (preto ? 'b' : 'w') : '=';
}

// ---------- O lance manteve o resultado? ----------
// r: avaliação do Stockfish da posição, do ponto de vista de quem joga nela. Devolve 'w', 'b' ou '='.
export const GANHO = 250;
export function resultado(fen, r) {
  const j = new Chess(fen), vez = j.turn();
  if (j.isCheckmate()) return outro(vez);
  if (j.isGameOver()) return '=';
  const exato = reiEPeao(fen); if (exato) return exato;
  if (!r) return null;
  // Quem não tem com o que dar mate não está ganhando, por mais que o motor prefira a posição dele.
  const v = r.tipo === 'mate' ? (r.v > 0 ? 9999 : -9999) : r.v, l = v >= GANHO ? vez : v <= -GANHO ? outro(vez) : '=';
  return l !== '=' && !deLado(fen, l).some(c => 'qrp'.includes(c)) && deLado(fen, l).length < 2 ? '=' : l;
}
export const esperado = f => f.meta === 'empate' ? '=' : f.lado;

// Terminou? Devolve null ou { ok, motivo }. feitos: quantos lances seus já foram jogados.
export function fimDoFinal(f, j, feitos) {
  const fen = j.fen();
  if (j.isCheckmate()) return { ok: j.turn() !== f.lado, motivo: 'mate' };
  if (j.isGameOver()) return { ok: f.meta === 'empate', motivo: j.isStalemate() ? 'afogamento' : j.isInsufficientMaterial() ? 'material' : j.isThreefoldRepetition() ? 'repetição' : 'cinquenta' };
  if (f.meta === 'ganhar' && j.turn() === f.lado && soRei(fen, outro(f.lado)) && daMate(fen, f.lado)) return { ok: true, motivo: 'material de mate' };
  if (f.meta === 'empate' && soRei(fen, outro(f.lado))) return { ok: true, motivo: 'sem peças' };
  if (f.meta === 'empate' && feitos >= f.n) return { ok: true, motivo: 'segurou' };
  return null;
}

// Nos finais de empate de rei e peão, o adversário escolhe o lance que deixa menos respostas certas, para o exercício ensinar.
export function lanceIncomodo(fen) {
  const j = new Chess(fen); if (reiEPeao(fen) !== '=') return null;
  let melhor = null, nota = Infinity;
  for (const m of j.moves({ verbose: true })) {
    j.move(m);
    if (!j.isGameOver() && reiEPeao(j.fen()) === '=') {
      const respostas = j.moves({ verbose: true }); let salvam = 0;
      for (const r of respostas) { j.move(r); if (soRei(j.fen(), 'w') && soRei(j.fen(), 'b') || reiEPeao(j.fen()) === '=') salvam++; j.undo(); }
      const comePeao = respostas.some(r => r.captured), n = (comePeao ? 50 : 0) + salvam / respostas.length - (m.piece === 'p' ? .05 : 0);
      if (n < nota) { nota = n; melhor = m.lan; }
    }
    j.undo();
  }
  return melhor;
}

// Traduz os nomes da base do Lichess para português. Nomes próprios ficam como estão.
const FAMILIAS = {
  'Sicilian Defense': 'Defesa Siciliana', 'Ruy Lopez': 'Ruy López (Espanhola)', 'French Defense': 'Defesa Francesa', "Queen's Gambit Declined": 'Gambito da Dama Recusado',
  'Italian Game': 'Abertura Italiana', 'English Opening': 'Abertura Inglesa', "King's Gambit Accepted": 'Gambito do Rei Aceito', "King's Gambit Declined": 'Gambito do Rei Recusado', "King's Gambit": 'Gambito do Rei',
  "King's Indian Defense": 'Índia do Rei', 'Caro-Kann Defense': 'Defesa Caro-Kann', 'Nimzo-Indian Defense': 'Defesa Nimzo-Índia', "Queen's Pawn Game": 'Abertura do Peão da Dama', 'Semi-Slav Defense': 'Defesa Semi-Eslava',
  'Semi-Slav Defense Accepted': 'Defesa Semi-Eslava Aceita', 'Dutch Defense': 'Defesa Holandesa', 'Benoni Defense': 'Defesa Benoni', "Queen's Gambit Accepted": 'Gambito da Dama Aceito', "Queen's Gambit": 'Gambito da Dama',
  "Queen's Indian Defense": 'Índia da Dama', 'Scotch Game': 'Abertura Escocesa', 'Indian Defense': 'Defesa Índia', 'Slav Defense': 'Defesa Eslava', "Petrov's Defense": 'Defesa Petroff (Russa)', 'Four Knights Game': 'Quatro Cavalos',
  'Three Knights Opening': 'Três Cavalos', 'Scandinavian Defense': 'Defesa Escandinava', 'Vienna Game': 'Abertura Vienense', 'Vienna Gambit': 'Gambito Vienense', "Bishop's Opening": 'Abertura do Bispo', 'Modern Defense': 'Defesa Moderna',
  "King's Pawn Game": 'Abertura do Peão do Rei', "King's Pawn Opening": 'Abertura do Peão do Rei', "King's Knight Opening": 'Abertura do Cavalo do Rei', 'Catalan Opening': 'Abertura Catalã', 'Polish Opening': 'Abertura Polonesa', 'Polish Defense': 'Defesa Polonesa',
  'Bogo-Indian Defense': 'Defesa Bogo-Índia', "King's Indian Attack": 'Ataque Índio do Rei', 'Hungarian Opening': 'Abertura Húngara', 'Center Game': 'Abertura do Centro', 'Center Game Accepted': 'Abertura do Centro Aceita',
  'Latvian Gambit': 'Gambito Letão', 'Latvian Gambit Accepted': 'Gambito Letão Aceito', 'Old Indian Defense': 'Índia Antiga', 'Rat Defense': 'Defesa do Rato', 'English Defense': 'Defesa Inglesa', 'Lion Defense': 'Defesa do Leão', 'Danish Gambit': 'Gambito Dinamarquês',
  'Danish Gambit Accepted': 'Gambito Dinamarquês Aceito', 'Danish Gambit Declined': 'Gambito Dinamarquês Recusado', 'London System': 'Sistema Londres', 'Elephant Gambit': 'Gambito Elefante', 'Pterodactyl Defense': 'Defesa Pterodáctilo',
  'Portuguese Opening': 'Abertura Portuguesa', "Queen's Indian Accelerated": 'Índia da Dama Acelerada', 'East Indian Defense': 'Índia do Leste', "Pseudo Queen's Indian Defense": 'Pseudo Índia da Dama', 'Hippopotamus Defense': 'Defesa Hipopótamo',
  'Mexican Defense': 'Defesa Mexicana', 'Kangaroo Defense': 'Defesa Canguru', 'Czech Defense': 'Defesa Tcheca', 'Irish Gambit': 'Gambito Irlandês', 'Australian Defense': 'Defesa Australiana', 'Slav Indian': 'Eslava-Índia', 'English Orangutan': 'Orangotango Inglês', 'Vulture Defense': 'Defesa do Abutre',
};
const TIPOS = { Variation: ['Variante', 'f'], Variations: ['Variantes', 'f'], Defense: ['Defesa', 'f'], Gambit: ['Gambito', 'm'], Attack: ['Ataque', 'm'], Line: ['Linha', 'f'], System: ['Sistema', 'm'], Countergambit: ['Contragambito', 'm'],
  Opening: ['Abertura', 'f'], Game: ['Abertura', 'f'], Formation: ['Formação', 'f'], Counterattack: ['Contra-ataque', 'm'], Trap: ['Armadilha', 'f'], Sacrifice: ['Sacrifício', 'm'], Invitation: ['Convite', 'm'], Transfer: ['Transferência', 'f'] };
const ADJ = { Swiss: ['Suíça', 'Suíço'], Romantic: ['Romântica', 'Romântico'], // [feminino, masculino]
  Closed: ['Fechada', 'Fechado'], Open: ['Aberta', 'Aberto'], Classical: ['Clássica', 'Clássico'], Modern: ['Moderna', 'Moderno'], Exchange: ['das Trocas', 'das Trocas'], Advance: ['do Avanço', 'do Avanço'], Main: ['Principal', 'Principal'],
  Old: ['Antiga', 'Antigo'], 'Two Knights': ['dos Dois Cavalos', 'dos Dois Cavalos'], 'Three Knights': ['dos Três Cavalos', 'dos Três Cavalos'], 'Four Knights': ['dos Quatro Cavalos', 'dos Quatro Cavalos'], 'Four Pawns': ['dos Quatro Peões', 'dos Quatro Peões'], 'Three Pawns': ['dos Três Peões', 'dos Três Peões'],
  Fianchetto: ['do Fianqueto', 'do Fianqueto'], Dragon: ['do Dragão', 'do Dragão'], 'Accelerated Dragon': ['do Dragão Acelerado', 'do Dragão Acelerado'], English: ['Inglesa', 'Inglês'], French: ['Francesa', 'Francês'], Symmetrical: ['Simétrica', 'Simétrico'], Accelerated: ['Acelerada', 'Acelerado'], Russian: ['Russa', 'Russo'],
  Hungarian: ['Húngara', 'Húngaro'], Berlin: ['Berlinense', 'Berlinense'], Orthodox: ['Ortodoxa', 'Ortodoxo'], Austrian: ['Austríaca', 'Austríaco'], Yugoslav: ['Iugoslava', 'Iugoslavo'], Scotch: ['Escocesa', 'Escocês'], Italian: ['Italiana', 'Italiano'], Spanish: ['Espanhola', 'Espanhol'], Dutch: ['Holandesa', 'Holandês'], Czech: ['Tcheca', 'Tcheco'],
  Polish: ['Polonesa', 'Polonês'], Swedish: ['Sueca', 'Sueco'], Norwegian: ['Norueguesa', 'Norueguês'], Danish: ['Dinamarquesa', 'Dinamarquês'], Icelandic: ['Islandesa', 'Islandês'], Vienna: ['Vienense', 'Vienense'], Viennese: ['Vienense', 'Vienense'], Normal: ['Normal', 'Normal'], Quiet: ['Tranquila', 'Tranquilo'], Central: ['Central', 'Central'],
  Deferred: ['Adiada', 'Adiado'], Reversed: ['Invertida', 'Invertido'], Semi: ['Semi', 'Semi'], 'Poisoned Pawn': ['do Peão Envenenado', 'do Peão Envenenado'], "King's Indian": ['Índia do Rei', 'Índio do Rei'], "Queen's Indian": ['Índia da Dama', 'Índio da Dama'], "King's Knight": ['do Cavalo do Rei', 'do Cavalo do Rei'], "King's Pawn": ['do Peão do Rei', 'do Peão do Rei'],
  "King's": ['do Rei', 'do Rei'], "Queen's": ['da Dama', 'da Dama'], "Bishop's": ['do Bispo', 'do Bispo'], Wing: ['de Flanco', 'de Flanco'], Center: ['do Centro', 'do Centro'], Anti: ['Anti', 'Anti'], Scandinavian: ['Escandinava', 'Escandinavo'], Sicilian: ['Siciliana', 'Siciliano'], Slav: ['Eslava', 'Eslavo'], Catalan: ['Catalã', 'Catalão'], Indian: ['Índia', 'Índio'], Leningrad: ['Leningrado', 'Leningrado'],
  'Fried Liver': ['Fígado Frito', 'Fígado Frito'], Halloween: ['Halloween', 'Halloween'], 'Noah\'s Ark': ['Arca de Noé', 'Arca de Noé'], "Queen's Knight": ['do Cavalo da Dama', 'do Cavalo da Dama'], Steinitz: ['Steinitz', 'Steinitz'] };
const FRASES = { Fianchetto: 'Fianqueto', 'with Max Lange Defense': 'com Defesa Max Lange', "Fool's Mate": 'Mate do Louco', "Scholar's Mate": 'Mate Pastor', 'Modern Variations': 'Variantes Modernas', Closed: 'Fechada', Open: 'Aberta', Accepted: 'Aceito', Declined: 'Recusado', 'Main Line': 'Linha Principal', Symmetrical: 'Simétrica', Dragon: 'Dragão', 'Two Knights Defense': 'Defesa dos Dois Cavalos', Classical: 'Clássica', 'Dragon Variation': 'Variante do Dragão', 'English Attack': 'Ataque Inglês', 'Fried Liver Attack': 'Ataque Fígado Frito' };
function parte(p) {
  p = p.trim(); if (FRASES[p]) return FRASES[p];
  p = p.replace(/^Delayed (.+)$/, '$1 Deferred').replace(/^Delayed (.+) (Variation|Attack|Gambit)$/, '$1 $2 Deferred').replace('Moscow', 'Moscou');
  let fim = '', g;
  const s = p.match(/^(.+) (Accepted|Declined|Deferred)$/); if (s) { p = s[1]; fim = s[2]; }
  p = p.replace(/^with (an? )?(early )?/, (_, _a, e) => e ? 'com (cedo) ' : 'com ');
  const t = p.match(/^(.+) (\w+)$/);
  if (t && TIPOS[t[2]]) { const [nome, gen] = TIPOS[t[2]]; g = gen; const a = ADJ[t[1]]; p = `${nome} ${a ? a[gen === 'f' ? 0 : 1] : t[1]}`; }
  if (fim) { const raiz = { Accepted: 'Aceit', Declined: 'Recusad', Deferred: 'Adiad' }[fim]; p += ` ${raiz}${g === 'f' ? 'a' : 'o'}`; }
  return p;
}
export function traduzir(nome) {
  const [fam, ...r] = nome.split(/: */); const [base, ...ext] = fam.split(/, */);
  const f = [FAMILIAS[base] || parte(base), ...ext.map(parte)].join(', ');
  return r.length ? `${f}: ${r.join(': ').split(/, */).map(parte).join(', ')}` : f;
}

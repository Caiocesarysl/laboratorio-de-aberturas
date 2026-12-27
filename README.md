# Laboratório de Aberturas

Use online em https://caiocesarysl.github.io/laboratorio-de-aberturas/ (no celular, dá para instalar como app pelo menu do navegador: "Adicionar à tela inicial" ou "Instalar app"; depois ele abre sem internet) ou abra `laboratorio.html` com dois cliques. É um arquivo só, funciona sem internet e guarda seu progresso no navegador.

## O que tem dentro

- **Aulas**: 40 aberturas e gambitos, 149 linhas, com plano dos dois lados e explicação lance a lance.
- **Treino**: você joga um lado de memória e o app responde. Linhas sem erro voltam em 1, 3, 7, 16 e 35 dias; repetir antes do dia marcado não adianta a revisão. A ajuda vem em dois passos (primeiro a peça, depois o lance), e no fim aparecem os lances que pediram ajuda. Dá para avançar sozinho depois do lance certo.
- **Meu repertório**: você escolhe as linhas que joga de Brancas e de Negras (ou começa por um conjunto pronto), e as revisões do dia mostram só elas. A tela avisa contra quais primeiros lances ainda falta uma resposta, e o treino segue de uma linha para a outra. Com partidas importadas, ela também soma os lances dos adversários que ficaram sem resposta, do que mais custou pontos ao que menos custou, e deixa pôr no repertório a linha da aula que responde.
- **Suas próprias linhas**: monte uma linha no laboratório e salve no repertório, ou importe um PGN com variantes (repertório, estudo do Lichess exportado, várias partidas): cada variante vira uma linha e os comentários viram anotações. Elas entram no treino, nas revisões, no Meu Jogo e no código de progresso. No mesmo dia, o começo que você já jogou em outra linha não se repete.
- **Anotações**: um texto seu em qualquer posição das aulas, das partidas ou do laboratório. A anotação aparece também no treino, e o laboratório lista todas.
- **Táticas das aberturas**: golpes curtos de partidas reais, separados pela abertura de onde nasceram, com o nome e a ideia de cada golpe. Voltam para revisão no mesmo ritmo do treino.
- **Finais básicos**: 16 posições (mates, rei e peão, torres e damas, defesas que empatam) jogadas contra o Stockfish. O app desfaz o lance que muda o resultado e explica por quê. Rei e peão contra rei usa uma tabela exata, montada no próprio app; os outros são julgados pelo Stockfish em profundidade 14.
- **Quadro de hoje**: o início junta as revisões do dia (linhas, partidas, exercícios, táticas e finais), continua de onde você parou e mostra os últimos 8 dias de estudo.
- **Laboratório**: tabuleiro livre que reconhece 3.865 variantes com nome, com busca, colagem de PGN (em português ou inglês) e FEN, cópia de PGN/FEN e análise do Stockfish. Mostra o resultado das partidas do acervo que passaram pela posição e o que os mestres jogaram em seguida. Se você experimentar um lance no meio de uma partida aberta, dá para voltar à linha original.
- **Estudo de Partidas**: partidas dos grandes enxadristas, com filtro por enxadrista, época e tipo. As partidas comentadas trazem contexto, ideia central, lições e os momentos decisivos explicados; as do acervo trazem só os lances conferidos, para rever com o Stockfish. No modo "Adivinhe o lance", você escolhe um lado e cada lance ganha uma nota de 0 a 10: o lance do mestre vale 10, e qualquer outro é medido pelo Stockfish contra ele (até 3 pontos de chance de vitória de diferença ainda vale 10); partidas revisadas voltam no mesmo ritmo do treino.
- **Meu Jogo**: importa suas partidas públicas do Lichess ou do Chess.com (só o nome de usuário, sem login) e compara com as aulas: em que lance você sai das linhas estudadas, onde os adversários tiram você da teoria, seu resultado em cada abertura e links para rever na aula, treinar a linha ou analisar no laboratório. As partidas ficam guardadas só no aparelho; atualizar soma as novas às antigas, sem perder análises, e um gráfico mostra a evolução do rating. Esta é a única parte do app que precisa de internet. Depois da primeira importação, o app busca as partidas novas ao abrir (dá para desligar em Ajustes) e mostra no início onde cada uma saiu do seu repertório: o lance que você tinha preparado, ou o lance do adversário que ainda está sem resposta.
- **Seus erros viram exercícios**: dentro do Meu Jogo, o Stockfish revisa as partidas importadas (cerca de um segundo por partida) e marca os lances em que sua chance de vitória caiu 10 pontos ou mais (15+ é erro grave). Cada suspeito, achado em profundidade 10, é confirmado em profundidade 14. Cada erro vira um exercício: você volta à posição e procura o lance certo; o motor aceita qualquer lance que mantenha a chance de vitória, mostra a refutação dos lances que não servem e a linha correta. Os exercícios entram na mesma revisão espaçada das aulas.
- **Jogar contra o computador**: de qualquer posição (linha de aula, partida histórica, laboratório ou exercício), com 8 níveis de força (de Iniciante a Máximo, cada um com a sua frequência de erros), escolha de cor, dica, voltar lance, relógio e revisão da partida com a sua precisão ao final. A partida pela metade fica guardada, com o relógio parado. O computador abre com lances do livro, só com o motor ou com os lances que os seus adversários mais jogam contra você no Meu Jogo, na mesma proporção.
- **Treinar uma variante contra o computador**: na partida desde o início, você escolhe a abertura (36, com 154 variantes) e o computador conduz o lado dele até ela, mesmo por outra ordem de lances. Marcando várias variantes, ele sorteia uma sem avisar. Se um lance seu sai do caminho, o app avisa e deixa voltar ou seguir. Até o 8º lance o computador joga com firmeza; depois, no nível escolhido.
- **Momentos críticos**: todas as partidas do Estudo de Partidas foram analisadas pelo Stockfish (profundidade 14, dois melhores lances por posição; numa amostra de 79 momentos conferida em profundidade 18, 78 se confirmaram; recapturas e fugas óbvias de peças atacadas não contam como decisivas). No lance a lance, a planilha marca com "!" os lances decisivos (o melhor valia 12+ pontos de chance de vitória a mais que o segundo, ou 6+ logo depois de um erro do adversário, e quem joga ainda tinha 30%+ de chance) e com "?" ou "??" os erros (queda de 15 ou 30+ pontos), cada um com a explicação do motor. No Adivinhe, dá para jogar só os momentos críticos de um lado.
- **Assistir aos lances**: aulas, partidas, laboratório e revisão passam os lances sozinhos, no tempo de ler cada explicação.
- **Ajustes**: cores do tabuleiro (verde, madeira, azul e grafite), notação, som e o código para levar o progresso, o repertório e as anotações a outro aparelho, que soma os dois lados sem apagar nada. Em "Sincronizar os aparelhos" (opcional), isso passa a ser automático pela internet, sem conta: um código secreto liga os aparelhos, e o progresso sai criptografado de cada um (detalhes em `servidor/LEIAME.md`).
- **Atalhos**: setas passam os lances, espaço assiste, F vira o tabuleiro, T abre a tela cheia (Esc sai), A liga a análise (três setas: a mais forte é o melhor lance, a média o segundo e a mais clara o terceiro), / vai para a busca e o botão direito marca casas e desenha setas.
- **Tela cheia**: o botão no topo da tela, ao lado do som (ou a tecla T), deixa só o tabuleiro e o painel de explicação. Continua ligada ao passar de uma linha para outra, e funciona também no iPhone, onde o tabuleiro ocupa toda a página. No app Android, as barras do sistema somem: deslize da borda para vê-las, e o botão voltar sai da tela cheia.
- **Busca**: em Aulas, Laboratório, Partidas, Táticas e Repertório, sem depender de acento nem da ordem das palavras, com o trecho encontrado em destaque.
- **Som das jogadas**: gravações reais de peças de madeira, com pequenas variações para nenhum lance soar igual ao outro, dois toques no roque e notas de marimba no xeque, na promoção, na linha concluída e no fim da partida. O volume fica em Ajustes, e o botão do topo liga e desliga.
- **Revisão da partida**: no estilo do Chess.com, para as partidas históricas (análise feita no build) e para as suas partidas importadas (analisadas no navegador em alguns segundos e guardadas). Cada lance recebe uma categoria (Brilhante, Excelente, Melhor, Ótimo, Bom, Livro, Imprecisão, Erro, Chance perdida, Capivarada), com a precisão de cada lado pela fórmula do Lichess, o gráfico da chance de vitória e a explicação de cada lance. Os limites de perda seguem o Lichess (5, 10 e 15 pontos de chance); o lance que o próprio motor indicou nunca conta como erro. "Traiçoeiro" ficou de fora porque o Chess.com não divulga o critério.

## Como mudar ou criar aulas

Edite os arquivos em `aulas/`. Formato:

    # id | Nome | ECO | w ou b (lado do aluno) | Grupo | Nível
    resumo: ...
    ideia: ...
    brancas: plano 1 | plano 2
    negras: ...
    cuidado: ...
    == principal | Nome da linha
    1. e4 {Explicação do lance.} e5 2. Nf3 {Dentro do texto, lances vão entre colchetes: [Bc4].}

Tipos de linha: principal, variante, gambito, armadilha, modelo. Para treinar a linha com o outro lado, acrescente `| w` ou `| b` ao título.
Os lances são escritos em inglês (N, B, R, Q, K); o app converte para português.

    npm install
    npm test         # confere os lances das aulas, partidas, táticas e finais e as regras de progresso
                     # a parte lenta pode ser dividida: node scripts/testar-variantes.mjs 1/3, 2/3 e 3/3 ao mesmo tempo
    npm run build    # gera laboratorio.html de novo

`node scripts/conferir-com-stockfish.mjs motor/stockfish-19-lite-single.js` aponta lances ruins sem marcação (leva uns 10 minutos).

## Como mudar ou criar partidas

Edite os arquivos em `partidas/`. Formato:

    # id | Título | Brancas | Negras | 1-0, 0-1 ou 1/2-1/2 | Ano | Evento | Época | w ou b (lado do estudo) | lance onde começa o "adivinhe"
    contexto: ...
    ideia: ...
    licoes: lição 1 | lição 2 | lição 3
    1. e4 e5 2. Nf3 ...
    @ 17...Be6 Comentário do lance. Lances citados no texto vão em inglês: [Qxb6].

As partidas do acervo ficam em `partidas/acervo/`, com o mesmo cabeçalho e os lances, sem contexto, ideia, lições nem notas.

O `npm test` confere se os lances são legais, se nenhuma partida aparece duas vezes, se cada nota bate com o lance da partida e se o lado do estudo é o vencedor.

## Variantes e níveis do computador

As aberturas da tela Jogar ficam em `dados/variantes.txt` (o formato está no início do arquivo). O `npm test` confere se o computador consegue levar a partida até cada uma, dos dois lados; ele lê o `laboratorio.html`, então rode `npm run build` antes.

Os níveis ficam em `src/niveis.mjs`: o Stockfish avalia os lances e o nível decide com que frequência e quanto o computador se engana. Para medir depois de mexer:

    node scripts/medir-niveis.mjs erros [posições] [motores]
    node scripts/medir-niveis.mjs duelos [partidas] [motores]

## Momentos críticos

    node scripts/momentos-criticos.mjs [motores] [profundidade]

Gera `partidas/criticos.json` e `partidas/revisao.json`, que o `npm run build` junta às partidas. A classificação dos lances fica em `src/revisao.mjs`, usada também no navegador. A análise bruta fica em `.cache/`: rodar de novo só analisa partidas novas ou alteradas, e mudar os critérios no início do script não exige rodar o motor outra vez. As 571 partidas levam cerca de 45 minutos com 10 motores.

## Táticas e finais

    node scripts/buscar-taticas.mjs [quantas por aula] [tudo]

Completa `taticas/taticas.json` com golpes para as aulas que ainda não têm nenhum (com "tudo", escolhe todos de novo), a partir da base de quebra-cabeças do Lichess (na cópia que o Lichess publica no Hugging Face): só golpes de até três lances, do 4º ao 11º lance da partida, com boa avaliação de quem já resolveu. A ligação de cada abertura com a aula fica no início do script.

    node scripts/conferir-finais.mjs

Compara os finais de `src/finais.mjs` com a base exata do Lichess, lance a lance: 965 de 965 lances foram julgados como nela.

## App Android

O GitHub monta o app a cada mudança no `laboratorio.html` (`.github/workflows/android.yml`) e publica o APK em
https://github.com/Caiocesarysl/laboratorio-de-aberturas/releases/download/android/laboratorio-de-aberturas.apk

O app (pasta `android/`) é uma WebView com o `laboratorio.html` embutido: funciona sem internet, exceto para importar partidas e sincronizar os aparelhos. A assinatura usa a chave guardada nos segredos do repositório (`ANDROID_CHAVE_P12` e `ANDROID_CHAVE_SENHA`); sem ela, as atualizações não instalam por cima da versão anterior.

## Programa para Windows

    powershell -ExecutionPolicy Bypass -File programa/gerar.ps1

Gera `Laboratório de Aberturas.exe` na área de trabalho a partir do `laboratorio.html` atual. Feche o programa antes de gerar de novo. O progresso fica em `%LOCALAPPDATA%\LaboratorioDeAberturas` e não se perde ao trocar o .exe.

## Estrutura

- `aulas/`: conteúdo didático
- `partidas/`: partidas históricas comentadas
- `taticas/`: golpes das aberturas
- `dados/eco/`: base de variantes; `dados/pecas/`: desenhos das peças
- `src/`: tabuleiro, livro, motor, análise em lote (`analista.js`), progresso, importação e análise das suas partidas (`meujogo.js`) e telas
- `programa/`: janela do Windows, ícone e gerador do .exe
- `scripts/`: validação, tradução dos nomes e construção

## Créditos e licenças

- Base de aberturas: lichess-org/chess-openings (CC0)
- Lances das partidas comentadas: conferidos na Wikipédia (em inglês e em alemão) e na base de partidas de mestres do Lichess. Os comentários foram escritos para este projeto e não foram revisados por um enxadrista titulado.
- Acervo: partidas reunidas a partir de estudos públicos de "melhores partidas" do Lichess. De 1950 em diante, cada partida só entra se estiver com os mesmos lances na base de mestres do Lichess, de onde vêm nomes, evento, data e resultado. Antes de 1950, só entra se aparecer igual em pelo menos dois estudos diferentes. Nenhum comentário dos estudos foi copiado.
- Táticas: base de quebra-cabeças do Lichess (CC0). Finais: conferidos na base exata de finais do Lichess; as explicações foram escritas para este projeto.
- Peças: cburnett, de Colin M.L. Burnett, via Lichess (GPLv2+)
- Stockfish.js 19 (GPLv3, texto em `motor/LICENCA-GPL3.txt`) e chess.js (BSD-2)
- Sons de madeira do SFX Kit, de Wyzowl (CC0 1.0, detalhes em `dados/sons/LEIAME.txt`)
- Fontes Alegreya e Alegreya Sans (OFL)

Este projeto é distribuído sob a GPLv3 (veja `LICENSE`), como exige o Stockfish.

# Laboratório de Aberturas

Use online em https://caiocesarysl.github.io/laboratorio-de-aberturas/ ou abra `laboratorio.html` com dois cliques. É um arquivo só, funciona sem internet e guarda seu progresso no navegador.

## O que tem dentro

- **Aulas**: 34 aberturas e gambitos, 115 linhas, com plano dos dois lados e explicação lance a lance.
- **Treino**: você joga um lado de memória e o app responde. Linhas sem erro voltam em 1, 3, 7, 16 e 35 dias.
- **Laboratório**: tabuleiro livre que reconhece 3.865 variantes com nome, com busca, colagem de PGN/FEN e análise do Stockfish.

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
    npm test         # confere se todos os lances são legais
    npm run build    # gera laboratorio.html de novo

`node scripts/conferir-com-stockfish.mjs motor/stockfish-19-lite-single.js` aponta lances ruins sem marcação (leva uns 10 minutos).

## Programa para Windows

    powershell -ExecutionPolicy Bypass -File programa/gerar.ps1

Gera `Laboratório de Aberturas.exe` na área de trabalho a partir do `laboratorio.html` atual. Feche o programa antes de gerar de novo. O progresso fica em `%LOCALAPPDATA%\LaboratorioDeAberturas` e não se perde ao trocar o .exe.

## Estrutura

- `aulas/`: conteúdo didático
- `dados/eco/`: base de variantes; `dados/pecas/`: desenhos das peças
- `src/`: tabuleiro, livro, motor, progresso e telas
- `programa/`: janela do Windows, ícone e gerador do .exe
- `scripts/`: validação, tradução dos nomes e construção

## Créditos e licenças

- Base de aberturas: lichess-org/chess-openings (CC0)
- Peças: cburnett, de Colin M.L. Burnett, via Lichess (GPLv2+)
- Stockfish.js 19 (GPLv3, texto em `motor/LICENCA-GPL3.txt`) e chess.js (BSD-2)
- Fontes Alegreya e Alegreya Sans (OFL)

Este projeto é distribuído sob a GPLv3 (veja `LICENSE`), como exige o Stockfish.

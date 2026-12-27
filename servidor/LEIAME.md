# Servidor da sincronização

Guarda o progresso de quem ativa "Sincronizar os aparelhos" em Ajustes. O conteúdo chega criptografado (AES-GCM, com chave derivada do código secreto no próprio aparelho); aqui ficam só o texto embaralhado, a data e um número de revisão.

Publicado em `https://laboratorio-sincronia.laboratorio-xadrez.workers.dev` (endereço em `servidor/endereco.txt`; sem esse arquivo, o app é construído sem a sincronização). Depois de mudar `worker.mjs`: `npx wrangler deploy` nesta pasta e `node scripts/testar-servidor.mjs` na raiz.

## Testar neste computador

    node scripts/testar-sincronia.mjs
    node scripts/servidor-local.mjs 8735

Para abrir o app ligado ao servidor local, construa com `SINCRONIA=http://127.0.0.1:8735` e `SAIDA=.cache/teste-sincronia.html` no ambiente.

## Publicar do zero, em outra conta

1. Criar a conta gratuita no Cloudflare e entrar com `npx wrangler login`.
2. Nesta pasta: `npx wrangler d1 create laboratorio-sincronia` e copiar o `database_id` para `wrangler.toml`.
3. `npx wrangler d1 execute laboratorio-sincronia --remote --file banco.sql`
4. `npx wrangler deploy`, que mostra o endereço do servidor.
5. Gravar esse endereço em `servidor/endereco.txt`, rodar `npm run build` e entregar o app como de costume.

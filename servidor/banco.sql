CREATE TABLE IF NOT EXISTS cofres (
  id TEXT PRIMARY KEY,      -- derivado do código; não permite descobri-lo
  token TEXT NOT NULL,      -- resumo SHA-256 da senha de acesso
  rev INTEGER NOT NULL,
  dado TEXT,                -- texto criptografado; NULL depois de apagado
  quando INTEGER NOT NULL
);

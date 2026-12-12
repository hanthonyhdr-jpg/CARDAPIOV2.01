-- Schema Inicial do Banco de Dados SQLite

PRAGMA foreign_keys = ON;

-- 1. Clientes (Estabelecimentos / Donos de estabelecimentos)
CREATE TABLE IF NOT EXISTS clientes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  email TEXT,
  whatsapp TEXT,
  observacoes TEXT,
  cep TEXT,
  endereco TEXT,
  cidade TEXT,
  uf TEXT,
  ativo INTEGER DEFAULT 1,
  criado_em TEXT DEFAULT (datetime('now', 'localtime')),
  atualizado_em TEXT DEFAULT (datetime('now', 'localtime'))
);

-- 2. Cardápios de cada Cliente
CREATE TABLE IF NOT EXISTS cardapios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente_id INTEGER NOT NULL,
  nome TEXT NOT NULL,
  slogan TEXT,
  logo TEXT,
  cor TEXT DEFAULT '#c62828',
  endereco TEXT,
  cep TEXT,
  rua TEXT,
  numero TEXT,
  bairro TEXT,
  cidade TEXT,
  uf TEXT,
  latitude REAL,
  longitude REAL,
  whatsapp TEXT,
  pix TEXT,
  pix_nome TEXT,
  codigo TEXT,
  horario TEXT,
  taxa_entrega_texto TEXT,
  valor_km REAL DEFAULT 0,
  valor_minimo REAL DEFAULT 0,
  raio_maximo REAL DEFAULT 0,
  permite_retirada INTEGER DEFAULT 1,
  modo_dados TEXT DEFAULT 'static', -- 'static', 'csv', 'xlsxHosted'
  csv_url TEXT,
  csv_url_adicionais TEXT,
  ativo INTEGER DEFAULT 1,
  criado_em TEXT DEFAULT (datetime('now', 'localtime')),
  atualizado_em TEXT DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE CASCADE
);

-- 3. Produtos do Cardápio
CREATE TABLE IF NOT EXISTS produtos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cardapio_id INTEGER NOT NULL,
  categoria TEXT DEFAULT 'Geral',
  subcategoria TEXT DEFAULT '',
  nome TEXT NOT NULL,
  descricao TEXT,
  preco REAL NOT NULL DEFAULT 0,
  imagem TEXT,
  tem_adicionais INTEGER DEFAULT 0,
  ordem INTEGER DEFAULT 0,
  ativo INTEGER DEFAULT 1,
  criado_em TEXT DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (cardapio_id) REFERENCES cardapios(id) ON DELETE CASCADE
);

-- 4. Adicionais do Cardápio
CREATE TABLE IF NOT EXISTS adicionais (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cardapio_id INTEGER NOT NULL,
  nome TEXT NOT NULL,
  preco REAL NOT NULL DEFAULT 0,
  imagem TEXT,
  ordem INTEGER DEFAULT 0,
  ativo INTEGER DEFAULT 1,
  criado_em TEXT DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (cardapio_id) REFERENCES cardapios(id) ON DELETE CASCADE
);

-- 5. Histórico e Versões de Cardápios (Backup de snapshot em JSON)
CREATE TABLE IF NOT EXISTS versoes_cardapio (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cardapio_id INTEGER NOT NULL,
  dados_json TEXT NOT NULL,
  observacao TEXT,
  criado_em TEXT DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (cardapio_id) REFERENCES cardapios(id) ON DELETE CASCADE
);

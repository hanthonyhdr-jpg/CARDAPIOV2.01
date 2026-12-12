const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs = require('fs');

const dbDir = path.resolve(__dirname, '..', 'database');
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const dbPath = path.join(dbDir, 'cardapios.sqlite');
const db = new DatabaseSync(dbPath);

// Habilitar foreign keys e WAL mode para performance
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

// Inicializar tabelas a partir do schema
const schemaPath = path.join(dbDir, 'schema.sql');
if (fs.existsSync(schemaPath)) {
  const schema = fs.readFileSync(schemaPath, 'utf8');
  db.exec(schema);
}

for (const column of ['cep', 'endereco', 'cidade', 'uf']) {
  try { db.exec(`ALTER TABLE clientes ADD COLUMN ${column} TEXT`); } catch (_) {}
}

try { db.exec('ALTER TABLE cardapios ADD COLUMN codigo TEXT'); } catch (_) {}

module.exports = db;

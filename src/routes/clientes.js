const express = require('express');
const router = express.Router();
const db = require('../db');

// Listar todos os clientes
router.get('/', (req, res) => {
  try {
    const busca = String(req.query.busca || '').trim();
    const params = [];
    let filtro = '';
    if (busca) {
      filtro = `AND (CAST(c.id AS TEXT) LIKE ? OR c.nome LIKE ? OR c.cep LIKE ? OR c.endereco LIKE ?)`;
      const term = `%${busca}%`;
      params.push(term, term, term, term);
    }
    const stmt = db.prepare(`
      SELECT c.*, 
        (SELECT COUNT(*) FROM cardapios WHERE cliente_id = c.id AND ativo = 1) AS total_cardapios
      FROM clientes c 
      WHERE c.ativo = 1 ${filtro}
      ORDER BY c.nome ASC
    `);
    const clientes = stmt.all(...params);
    res.json({ success: true, data: clientes });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Buscar cliente por ID com seus cardápios
router.get('/:id', (req, res) => {
  try {
    const stmt = db.prepare('SELECT * FROM clientes WHERE id = ?');
    const cliente = stmt.get(req.params.id);
    if (!cliente) return res.status(404).json({ success: false, error: 'Cliente não encontrado' });

    const cardapiosStmt = db.prepare('SELECT * FROM cardapios WHERE cliente_id = ? AND ativo = 1 ORDER BY id DESC');
    cliente.cardapios = cardapiosStmt.all(req.params.id);

    res.json({ success: true, data: cliente });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Criar cliente
router.post('/', (req, res) => {
  try {
    const { nome, email, whatsapp, observacoes, cep, endereco, cidade, uf } = req.body;
    if (!nome || !nome.trim()) {
      return res.status(400).json({ success: false, error: 'O nome do cliente é obrigatório.' });
    }

    const stmt = db.prepare(`
      INSERT INTO clientes (nome, email, whatsapp, observacoes, cep, endereco, cidade, uf)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(nome.trim(), email || '', whatsapp || '', observacoes || '', cep || '', endereco || '', cidade || '', uf || '');

    const novoCliente = db.prepare('SELECT * FROM clientes WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ success: true, data: novoCliente });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Atualizar cliente
router.put('/:id', (req, res) => {
  try {
    const { nome, email, whatsapp, observacoes, cep, endereco, cidade, uf } = req.body;
    const stmt = db.prepare(`
      UPDATE clientes
      SET nome = COALESCE(?, nome),
          email = COALESCE(?, email),
          whatsapp = COALESCE(?, whatsapp),
           observacoes = COALESCE(?, observacoes),
           cep = COALESCE(?, cep),
           endereco = COALESCE(?, endereco),
           cidade = COALESCE(?, cidade),
           uf = COALESCE(?, uf),
          atualizado_em = datetime('now', 'localtime')
      WHERE id = ?
    `);
    stmt.run(nome ? nome.trim() : null, email, whatsapp, observacoes, cep, endereco, cidade, uf, req.params.id);

    const atualizado = db.prepare('SELECT * FROM clientes WHERE id = ?').get(req.params.id);
    res.json({ success: true, data: atualizado });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Excluir cliente (soft delete)
router.delete('/:id', (req, res) => {
  try {
    const stmt = db.prepare(`UPDATE clientes SET ativo = 0, atualizado_em = datetime('now', 'localtime') WHERE id = ?`);
    stmt.run(req.params.id);
    res.json({ success: true, message: 'Cliente desativado com sucesso.' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;

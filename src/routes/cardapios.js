const express = require('express');
const router = express.Router();
const db = require('../db');

// Listar cardápios (com filtro opcional por cliente_id)
router.get('/', (req, res) => {
  try {
    const { cliente_id } = req.query;
    let query = `
      SELECT card.*, c.nome as cliente_nome
      FROM cardapios card
      JOIN clientes c ON card.cliente_id = c.id
      WHERE card.ativo = 1
    `;
    const params = [];
    if (cliente_id) {
      query += ' AND card.cliente_id = ?';
      params.push(cliente_id);
    }
    query += ' ORDER BY card.id DESC';

    const cardapios = db.prepare(query).all(...params);
    res.json({ success: true, data: cardapios });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Buscar cardápio completo com produtos e adicionais
router.get('/:id', (req, res) => {
  try {
    const cardapio = db.prepare(`
      SELECT card.*, c.nome as cliente_nome
      FROM cardapios card
      JOIN clientes c ON card.cliente_id = c.id
      WHERE card.id = ?
    `).get(req.params.id);

    if (!cardapio) return res.status(404).json({ success: false, error: 'Cardápio não encontrado' });

    cardapio.produtos = db.prepare('SELECT * FROM produtos WHERE cardapio_id = ? AND ativo = 1 ORDER BY ordem ASC, id ASC').all(req.params.id);
    cardapio.adicionais = db.prepare('SELECT * FROM adicionais WHERE cardapio_id = ? AND ativo = 1 ORDER BY ordem ASC, id ASC').all(req.params.id);

    res.json({ success: true, data: cardapio });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Criar novo cardápio (e opcionalmente importar produtos/adicionais juntos)
router.post('/', (req, res) => {
  try {
    const {
      cliente_id, nome, slogan, logo, cor, endereco, cep, rua, numero, bairro,
      cidade, uf, latitude, longitude, whatsapp, pix, pix_nome, codigo, horario,
      taxa_entrega_texto, valor_km, valor_minimo, raio_maximo, permite_retirada,
      modo_dados, csv_url, csv_url_adicionais, produtos, adicionais
    } = req.body;

    if (!cliente_id) {
      return res.status(400).json({ success: false, error: 'O cliente_id é obrigatório.' });
    }
    if (!nome || !nome.trim()) {
      return res.status(400).json({ success: false, error: 'O nome do estabelecimento é obrigatório.' });
    }

    const stmt = db.prepare(`
      INSERT INTO cardapios (
        cliente_id, nome, slogan, logo, cor, endereco, cep, rua, numero, bairro,
        cidade, uf, latitude, longitude, whatsapp, pix, pix_nome, codigo, horario,
        taxa_entrega_texto, valor_km, valor_minimo, raio_maximo, permite_retirada,
        modo_dados, csv_url, csv_url_adicionais
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?
      )
    `);

    const result = stmt.run(
      cliente_id, nome.trim(), slogan || '', logo || '', cor || '#c62828',
      endereco || '', cep || '', rua || '', numero || '', bairro || '',
      cidade || '', uf || '', latitude || null, longitude || null,
      whatsapp || '', pix || '', pix_nome || '', codigo || '', horario || '',
      taxa_entrega_texto || '', valor_km || 0, valor_minimo || 0, raio_maximo || 0,
      permite_retirada !== undefined ? (permite_retirada ? 1 : 0) : 1,
      modo_dados || 'static', csv_url || '', csv_url_adicionais || ''
    );

    const cardapioId = result.lastInsertRowid;

    // Se vierem produtos no payload, inserir
    if (Array.isArray(produtos) && produtos.length) {
      const prodStmt = db.prepare(`
        INSERT INTO produtos (cardapio_id, categoria, subcategoria, nome, descricao, preco, imagem, tem_adicionais, ordem)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      produtos.forEach((p, idx) => {
        prodStmt.run(cardapioId, p.categoria || 'Geral', p.subcategoria || '', p.nome, p.descricao || '', p.preco || 0, p.imagem || '', p.tem_adicionais ? 1 : 0, idx);
      });
    }

    // Se vierem adicionais no payload, inserir
    if (Array.isArray(adicionais) && adicionais.length) {
      const adicStmt = db.prepare(`
        INSERT INTO adicionais (cardapio_id, nome, preco, imagem, ordem)
        VALUES (?, ?, ?, ?, ?)
      `);
      adicionais.forEach((a, idx) => {
        adicStmt.run(cardapioId, a.nome, a.preco || 0, a.imagem || '', idx);
      });
    }

    res.status(201).json({ success: true, data: { id: cardapioId, message: 'Cardápio criado com sucesso!' } });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Atualizar cardápio
router.put('/:id', (req, res) => {
  try {
    const id = req.params.id;
    const {
      nome, slogan, logo, cor, endereco, cep, rua, numero, bairro,
      cidade, uf, latitude, longitude, whatsapp, pix, pix_nome, codigo, horario,
      taxa_entrega_texto, valor_km, valor_minimo, raio_maximo, permite_retirada,
      modo_dados, csv_url, csv_url_adicionais, produtos, adicionais
    } = req.body;

    const stmt = db.prepare(`
      UPDATE cardapios SET
        nome = COALESCE(?, nome),
        slogan = COALESCE(?, slogan),
        logo = COALESCE(?, logo),
        cor = COALESCE(?, cor),
        endereco = COALESCE(?, endereco),
        cep = COALESCE(?, cep),
        rua = COALESCE(?, rua),
        numero = COALESCE(?, numero),
        bairro = COALESCE(?, bairro),
        cidade = COALESCE(?, cidade),
        uf = COALESCE(?, uf),
        latitude = COALESCE(?, latitude),
        longitude = COALESCE(?, longitude),
        whatsapp = COALESCE(?, whatsapp),
        pix = COALESCE(?, pix),
        pix_nome = COALESCE(?, pix_nome),
        codigo = COALESCE(?, codigo),
        horario = COALESCE(?, horario),
        taxa_entrega_texto = COALESCE(?, taxa_entrega_texto),
        valor_km = COALESCE(?, valor_km),
        valor_minimo = COALESCE(?, valor_minimo),
        raio_maximo = COALESCE(?, raio_maximo),
        permite_retirada = COALESCE(?, permite_retirada),
        modo_dados = COALESCE(?, modo_dados),
        csv_url = COALESCE(?, csv_url),
        csv_url_adicionais = COALESCE(?, csv_url_adicionais),
        atualizado_em = datetime('now', 'localtime')
      WHERE id = ?
    `);

    stmt.run(
      nome, slogan, logo, cor, endereco, cep, rua, numero, bairro,
      cidade, uf, latitude, longitude, whatsapp, pix, pix_nome, codigo ?? null, horario,
      taxa_entrega_texto, valor_km, valor_minimo, raio_maximo,
      permite_retirada !== undefined ? (permite_retirada ? 1 : 0) : null,
      modo_dados, csv_url, csv_url_adicionais, id
    );

    // Se forneceu produtos na atualização, substituir os antigos
    if (Array.isArray(produtos)) {
      db.prepare('DELETE FROM produtos WHERE cardapio_id = ?').run(id);
      const prodStmt = db.prepare(`
        INSERT INTO produtos (cardapio_id, categoria, subcategoria, nome, descricao, preco, imagem, tem_adicionais, ordem)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      produtos.forEach((p, idx) => {
        prodStmt.run(id, p.categoria || 'Geral', p.subcategoria || '', p.nome, p.descricao || '', p.preco || 0, p.imagem || '', p.tem_adicionais ? 1 : 0, idx);
      });
    }

    // Se forneceu adicionais na atualização, substituir os antigos
    if (Array.isArray(adicionais)) {
      db.prepare('DELETE FROM adicionais WHERE cardapio_id = ?').run(id);
      const adicStmt = db.prepare(`
        INSERT INTO adicionais (cardapio_id, nome, preco, imagem, ordem)
        VALUES (?, ?, ?, ?, ?)
      `);
      adicionais.forEach((a, idx) => {
        adicStmt.run(id, a.nome, a.preco || 0, a.imagem || '', idx);
      });
    }

    res.json({ success: true, message: 'Cardápio atualizado com sucesso.' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Duplicar cardápio (útil para criar promoções ou copiar modelo para outro cliente)
router.post('/:id/duplicar', (req, res) => {
  try {
    const id = req.params.id;
    const { novo_cliente_id, novo_nome } = req.body;

    const original = db.prepare('SELECT * FROM cardapios WHERE id = ?').get(id);
    if (!original) return res.status(404).json({ success: false, error: 'Cardápio original não encontrado' });

    const destinoClienteId = novo_cliente_id || original.cliente_id;
    const destinoNome = novo_nome || (original.nome + ' (Cópia)');

    const stmt = db.prepare(`
      INSERT INTO cardapios (
        cliente_id, nome, slogan, logo, cor, endereco, cep, rua, numero, bairro,
        cidade, uf, latitude, longitude, whatsapp, pix, pix_nome, codigo, horario,
        taxa_entrega_texto, valor_km, valor_minimo, raio_maximo, permite_retirada,
        modo_dados, csv_url, csv_url_adicionais
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?
      )
    `);

    const result = stmt.run(
      destinoClienteId, destinoNome, original.slogan, original.logo, original.cor,
      original.endereco, original.cep, original.rua, original.numero, original.bairro,
      original.cidade, original.uf, original.latitude, original.longitude,
      original.whatsapp, original.pix, original.pix_nome, original.codigo || '', original.horario,
      original.taxa_entrega_texto, original.valor_km, original.valor_minimo, original.raio_maximo,
      original.permite_retirada, original.modo_dados, original.csv_url, original.csv_url_adicionais
    );

    const novoId = result.lastInsertRowid;

    // Copiar produtos
    const produtos = db.prepare('SELECT * FROM produtos WHERE cardapio_id = ?').all(id);
    const prodStmt = db.prepare(`
      INSERT INTO produtos (cardapio_id, categoria, subcategoria, nome, descricao, preco, imagem, tem_adicionais, ordem)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    produtos.forEach(p => {
      prodStmt.run(novoId, p.categoria, p.subcategoria, p.nome, p.descricao, p.preco, p.imagem, p.tem_adicionais, p.ordem);
    });

    // Copiar adicionais
    const adicionais = db.prepare('SELECT * FROM adicionais WHERE cardapio_id = ?').all(id);
    const adicStmt = db.prepare(`
      INSERT INTO adicionais (cardapio_id, nome, preco, imagem, ordem)
      VALUES (?, ?, ?, ?, ?)
    `);
    adicionais.forEach(a => {
      adicStmt.run(novoId, a.nome, a.preco, a.imagem, a.ordem);
    });

    res.status(201).json({ success: true, data: { id: novoId, message: 'Cardápio duplicado com sucesso!' } });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Desativar / Excluir cardápio
router.delete('/:id', (req, res) => {
  try {
    db.prepare('UPDATE cardapios SET ativo = 0, atualizado_em = datetime("now", "localtime") WHERE id = ?').run(req.params.id);
    res.json({ success: true, message: 'Cardápio desativado com sucesso.' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;

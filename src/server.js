const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Servir arquivos estáticos (o gerador e arquivos do painel)
app.use(express.static(path.resolve(__dirname, '..', 'public')));
// Servir a raiz também para compatibilidade
app.use(express.static(path.resolve(__dirname, '..')));

// Rotas da API
const clientesRoutes = require('./routes/clientes');
const cardapiosRoutes = require('./routes/cardapios');

app.use('/api/clientes', clientesRoutes);
app.use('/api/cardapios', cardapiosRoutes);

// Endpoint de status
app.get('/api/status', (req, res) => {
  res.json({
    status: 'online',
    timestamp: new Date().toISOString(),
    servico: 'Gerador de Cardápios Multi-Clientes'
  });
});

// Proxy para buscar CSV do Google Sheets contornando CORS
app.get('/api/proxy-csv', async (req, res) => {
  const { url } = req.query;
  if (!url) return res.status(400).send('URL obrigatória');

  // Candidatos de URL
  const candidatos = [];
  try {
    const u = new URL(url);
    if (u.pathname.includes('/spreadsheets/d/e/')) {
      const gid = u.searchParams.get('gid') || (u.hash.match(/gid=(\d+)/) || [])[1] || '0';
      let basePath = u.pathname.replace(/\/pubhtml\/?$/, '/pub');
      if (!basePath.endsWith('/pub')) basePath = basePath.replace(/\/$/, '') + '/pub';
      candidatos.push(`${u.origin}${basePath}?gid=${encodeURIComponent(gid)}&single=true&output=csv`);
      candidatos.push(`${u.origin}${basePath}?output=csv`);
    } else {
      const marca = '/spreadsheets/d/';
      const i = u.pathname.indexOf(marca);
      if (i !== -1) {
        const resto = u.pathname.slice(i + marca.length).split('/');
        const id = resto[0];
        if (id && id !== 'e') {
          const gid = u.searchParams.get('gid') || '0';
          candidatos.push(`https://docs.google.com/spreadsheets/d/${id}/export?format=csv&gid=${encodeURIComponent(gid)}`);
          candidatos.push(`https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv&gid=${encodeURIComponent(gid)}`);
        }
      }
    }
  } catch (_) {}
  candidatos.push(url);

  for (const cand of candidatos) {
    try {
      const response = await fetch(cand, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
      });
      if (!response.ok) continue;
      const text = await response.text();
      const ini = text.trim().slice(0, 15).toLowerCase();
      if (!text.trim() || ini.startsWith('<!doctype') || ini.startsWith('<html')) continue;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res.send(text);
    } catch (_) {}
  }

  res.status(502).send('Não foi possível obter o CSV via proxy.');
});

// Lista imagens públicas de uma pasta do Google Drive pelo nome.
// O endpoint público do Drive exige que a pasta esteja compartilhada.
app.get('/api/drive-images', async (req, res) => {
  const folderUrl = String(req.query.folder || '');
  const match = folderUrl.match(/folders\/([a-zA-Z0-9_-]+)/);
  if (!match) return res.status(400).json({ error: 'Link de pasta do Google Drive inválido.' });

  const folderId = match[1];
  const query = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
  const fields = encodeURIComponent('files(id,name,mimeType)');
  const apiKey = process.env.GOOGLE_DRIVE_API_KEY;
  const url = `https://www.googleapis.com/drive/v3/files?q=${query}&fields=${fields}&pageSize=1000&orderBy=name${apiKey ? `&key=${encodeURIComponent(apiKey)}` : ''}`;

  try {
    const response = await fetch(url);
    const data = await response.json();
    if (!response.ok) return res.status(response.status).json({ error: data.error?.message || 'A pasta não pôde ser lida.', needsApiKey: !apiKey });

    const allFiles = data.files || [];
    const csvFile = allFiles.find(file => file.name.toLowerCase() === 'produtos.csv');
    const files = allFiles.filter(file => file.mimeType.startsWith('image/')).map(file => ({
      id: file.id,
      name: file.name,
      url: `https://drive.google.com/thumbnail?id=${file.id}&sz=w800`
    }));
    res.json({ files, csvUrl: csvFile ? `https://drive.google.com/uc?export=download&id=${csvFile.id}` : '' });
  } catch (error) {
    res.status(502).json({ error: 'Não foi possível consultar o Google Drive.' });
  }
});

// Inicialização
app.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(`🚀 Servidor Multi-Clientes rodando em: http://localhost:${PORT}`);
  console.log(`📁 Painel disponível no navegador!`);
  console.log(`=======================================================`);
});

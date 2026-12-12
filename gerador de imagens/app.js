const imageInput = document.querySelector('#imageInput');
const csvInput = document.querySelector('#csvInput');
const csvName = document.querySelector('#csvName');
const folderInput = document.querySelector('#folderInput');
const folderName = document.querySelector('#folderName');
const clientNameInput = document.querySelector('#clientName');
const productList = document.querySelector('#productList');
const productCount = document.querySelector('#productCount');
const emptyState = document.querySelector('#emptyState');
const clearButton = document.querySelector('#clearButton');
const generateButton = document.querySelector('#generateButton');
const previewButton = document.querySelector('#previewButton');
const previewSummary = document.querySelector('#previewSummary');
const statusElement = document.querySelector('#status');

const products = [];
let csvLoaded = false;
let previewsReady = false;


function slugify(value) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/\.[^/.]+$/, '').replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'produto';
}

function displayName(fileName) {
  return fileName.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/\b\w/g, char => char.toUpperCase()) || 'Produto';
}

function uniqueId(base) {
  let id = base;
  let index = 2;
  while (products.some(product => product.id === id)) id = `${base}-${index++}`;
  return id;
}

function normalizeMatch(value) { return slugify(String(value).replace(/\.[^/.]+$/, '')); }

function matchProductImage(product, file) {
  const fileBase = normalizeMatch(file.name);
  const expectedImg = normalizeMatch(product.imageName || '');
  const expectedName = normalizeMatch(product.name || '');
  const expectedId = normalizeMatch(product.id || '');

  if (expectedImg && fileBase === expectedImg) return true;
  if (fileBase === expectedName || fileBase === expectedId) return true;
  if (expectedImg && (fileBase.includes(expectedImg) || expectedImg.includes(fileBase))) return true;
  if (expectedName && (fileBase.includes(expectedName) || expectedName.includes(fileBase))) return true;
  return false;
}

function parseRows(rows) {
  if (rows.length < 2) throw new Error('A planilha precisa ter cabeçalho e pelo menos um produto.');
  const headers = rows[0].map(normalizeMatch);
  const find = (...names) => names.map(name => headers.indexOf(normalizeMatch(name))).find(index => index >= 0);
  const nameIndex = find('nome', 'name', 'produto');
  if (nameIndex === undefined) throw new Error('A planilha precisa ter uma coluna "nome".');
  return rows.slice(1).map((values, rowIndex) => {
    const name = String(values[nameIndex] ?? '').trim(); if (!name) return null;
    const value = (...names) => { const index = find(...names); return index === undefined ? '' : String(values[index] ?? '').trim(); };
    return { id: slugify(value('produto_id', 'id') || name), name, description: value('descricao', 'description'), price: value('preco', 'price'), category: value('categoria', 'category'), extras: value('adicionais', 'extras', 'extra'), imageName: value('imagem', 'image', 'arquivo'), row: rowIndex + 2, file: null, previewUrl: '', previewBlob: null };
  }).filter(Boolean);
}

function parseCsv(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(line => line.trim());
  if (lines.length < 2) throw new Error('O CSV precisa ter cabeçalho e pelo menos um produto.');
  const separator = lines[0].includes(';') ? ';' : ',';
  const parseLine = line => line.split(separator).map(value => value.trim().replace(/^"|"$/g, '').replace(/""/g, '"'));
  return parseRows(lines.map(parseLine));
}

function setStatus(message, isError = false) {
  statusElement.textContent = message;
  statusElement.classList.toggle('error', isError);
}

function render() {
  productList.innerHTML = '';
  const count = products.length;
  productCount.textContent = count ? `${count} ${count === 1 ? 'produto selecionado' : 'produtos selecionados'}` : 'Nenhuma imagem selecionada';
  emptyState.hidden = count > 0;
  clearButton.hidden = count === 0;
  const incomplete = count === 0;
  previewButton.disabled = incomplete;
  generateButton.disabled = count === 0 || !previewsReady;

  products.forEach((product, index) => {
    const item = document.createElement('article');
    item.className = 'product';
    item.innerHTML = `
        <img class="preview" src="${product.previewUrl || ''}" alt="Prévia de ${product.name}">
      <div class="product-fields">
        <label class="field"><span>Nome do produto</span><input data-field="name" value="${escapeHtml(product.name)}"></label>
        <label class="field"><span>Preço</span><input data-field="price" inputmode="decimal" value="${escapeHtml(product.price)}" placeholder="Ex.: 12,90"></label>
        <label class="field"><span>Categoria</span><input data-field="category" value="${escapeHtml(product.category)}" placeholder="Ex.: Lanches"></label>
        <label class="field field-wide"><span>Adicionais</span><input data-field="extras" value="${escapeHtml(product.extras)}" placeholder="Ex.: Bacon:3,00 | Queijo:2,00"></label>
        <div class="file-name">Imagem: ${product.file ? escapeHtml(product.file.name) : 'imagem-base será criada'} · saída: ${product.id}.webp</div>
        <label class="choose-image">Escolher/substituir imagem deste produto<input type="file" accept="image/jpeg,image/png,image/webp" data-product-image></label>
      </div>`;
    item.querySelectorAll('[data-field]').forEach(input => {
      input.addEventListener('input', event => {
        product[event.target.dataset.field] = event.target.value;
      });
    });
    item.querySelector('[data-product-image]').addEventListener('change', event => {
      const file = event.target.files[0];
      if (!file) return;
      if (product.previewUrl) URL.revokeObjectURL(product.previewUrl);
      product.file = file;
      product.previewUrl = URL.createObjectURL(file);
      product.previewBlob = null;
      previewsReady = false;
      previewSummary.hidden = true;
      setStatus(`Imagem de ${product.name} substituída. Gere as prévias novamente.`);
      render();
    });
    productList.appendChild(item);
  });
}

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));
}

imageInput.addEventListener('change', event => {
  if (!csvLoaded) { setStatus('Carregue o CSV antes das imagens.', true); imageInput.value = ''; return; }
  [...event.target.files].forEach(file => {
    const product = products.find(item => matchProductImage(item, file));
    if (product) { product.file = file; product.previewUrl = URL.createObjectURL(file); }
  });
  imageInput.value = '';
  const missing = products.filter(product => !product.file).length;
  previewsReady = false;
  previewSummary.hidden = true;
  setStatus(missing ? `${missing} produto(s) ainda estão sem imagem.` : 'Todas as imagens foram associadas. Clique em Gerar prévias.');
  render();
});

folderInput.addEventListener('change', event => {
  if (!csvLoaded) { setStatus('Carregue o CSV antes da pasta de imagens.', true); folderInput.value = ''; return; }
  const files = [...event.target.files];
  products.forEach(product => {
    const file = files.find(candidate => matchProductImage(product, candidate));
    if (file) {
      if (product.previewUrl) URL.revokeObjectURL(product.previewUrl);
      product.file = file;
      product.previewUrl = URL.createObjectURL(file);
      product.previewBlob = null;
    }
  });
  folderName.textContent = `${files.length} imagem(ns) encontrada(s) na pasta`;
  previewsReady = false;
  previewSummary.hidden = true;
  const missing = products.filter(product => !product.file).length;
  setStatus(missing ? `${missing} produto(s) não encontraram imagem correspondente.` : 'Todos os produtos foram associados às imagens. Gere as prévias.');
  render();
  folderInput.value = '';
});

csvInput.addEventListener('change', async event => {
  const file = event.target.files[0]; if (!file) return;
  try {
    let imported;
    if (/\.(xlsx?|xlsb|xlsm)$/i.test(file.name) || file.type.includes('spreadsheet') || file.type === 'application/octet-stream') {
      if (!window.XLSX) throw new Error('A biblioteca Excel não foi carregada. Verifique a conexão.');
      const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      imported = parseRows(XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' }));
    } else {
      imported = parseCsv(await file.text());
    }
    products.length = 0;
    products.push(...imported);
    csvLoaded = true;
    previewsReady = false;
    csvName.textContent = `${file.name} · ${products.length} produto(s) carregado(s)`;
    setStatus('Lista carregada. Clique em Gerar prévias para criar uma imagem fictícia para cada produto.');
    render();
  }
  catch (error) { csvLoaded = false; setStatus(error.message, true); }
  csvInput.value = '';
});

clearButton.addEventListener('click', () => {
  products.forEach(product => URL.revokeObjectURL(product.previewUrl));
  products.length = 0;
  csvLoaded = false;
  previewsReady = false;
  csvName.textContent = 'Use um CSV com nome, descrição, preço e categoria.';
  folderName.textContent = 'Selecione a pasta com as imagens dos produtos.';
  setStatus('');
  render();
});

function resizeImage(file) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.onload = () => {
      const canvas = document.createElement('canvas');
      const size = 800;
      canvas.width = size;
      canvas.height = size;
      const context = canvas.getContext('2d');
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, size, size);
      const scale = Math.min(size / image.width, size / image.height);
      const width = image.width * scale;
      const height = image.height * scale;
      context.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);
      URL.revokeObjectURL(url);
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Não foi possível processar uma imagem.')), 'image/webp', .86);
    };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error(`Imagem inválida: ${file.name}`)); };
    image.src = url;
  });
}

function csvValue(value) { return `"${String(value ?? '').replace(/"/g, '""')}"`; }

function productFileName(product) {
  return `${slugify(product.name || product.id)}.webp`;
}

function driveFileUrl(value) {
  const raw = String(value || '').trim();
  if (/^https?:\/\//i.test(raw)) return raw;
  return raw ? `https://drive.google.com/uc?export=view&id=${encodeURIComponent(raw)}` : '';
}

previewButton.addEventListener('click', async () => {
  previewButton.disabled = true;
  setStatus('Criando prévias das imagens...');
  try {
    let completed = 0;
    for (const product of products) {
      if (!product.file) {
        product.previewBlob = await createBaseImage(product.name);
      } else {
        product.previewBlob = await resizeImage(product.file);
      }
      if (product.previewUrl) URL.revokeObjectURL(product.previewUrl);
      product.previewUrl = URL.createObjectURL(product.previewBlob);
      completed += 1;
      setStatus(`Criando prévias: ${completed}/${products.length}`);
    }
    previewsReady = true;
    previewSummary.hidden = false;
    previewSummary.textContent = `${products.length} prévia(s) criada(s) em 800 × 800 px. Revise as imagens acima e, se estiver tudo certo, gere o pacote ZIP.`;
    setStatus('Prévia concluída. O pacote ZIP está liberado.');
    render();
  } catch (error) { setStatus(error.message || 'Não foi possível criar as prévias.', true); }
  finally { previewButton.disabled = false; }
});

function createBaseImage(name) {
  return new Promise(resolve => {
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 800;
    const context = canvas.getContext('2d');
    context.fillStyle = '#f3eee5';
    context.fillRect(0, 0, 800, 800);
    context.fillStyle = '#6f6b63';
    context.textAlign = 'center';
    context.font = '700 42px Arial';
    const words = name.split(/\s+/);
    let line = '';
    const lines = [];
    words.forEach(word => {
      const next = `${line} ${word}`.trim();
      if (context.measureText(next).width > 650 && line) { lines.push(line); line = word; } else line = next;
    });
    if (line) lines.push(line);
    lines.slice(0, 3).forEach((text, index) => context.fillText(text, 400, 365 + index * 58));
    context.font = '24px Arial';
    context.fillText('SUBSTITUA ESTA IMAGEM', 400, 570);
    canvas.toBlob(resolve, 'image/webp', .86);
  });
}

generateButton.addEventListener('click', async () => {
  const clientName = clientNameInput.value.trim();
  if (!clientName) { clientNameInput.focus(); setStatus('Informe o nome do cliente.', true); return; }
  if (!window.JSZip) { setStatus('A biblioteca do ZIP não foi carregada. Verifique a conexão.', true); return; }
  generateButton.disabled = true;
  setStatus('Processando imagens...');
  try {
    const zip = new JSZip();
    const folder = zip.folder(`Produtos_${slugify(clientName)}`);
    const rows = [['produto_id', 'nome', 'descricao', 'preco', 'categoria', 'adicionais', 'imagem', 'ativo']];
    for (const product of products) {
      const blob = product.previewBlob || await resizeImage(product.file);
      const imagePath = `imagens/${productFileName(product)}`;
      folder.file(imagePath, blob);
      rows.push([product.id, product.name, product.description, product.price, product.category, product.extras, imagePath, 'true']);
    }
    const csv = '\uFEFF' + rows.map(row => row.map(csvValue).join(';')).join('\r\n');
    folder.file('produtos.csv', csv);
    const output = await zip.generateAsync({ type: 'blob' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(output);
    link.download = `Produtos_${slugify(clientName)}.zip`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    setStatus('Pacote gerado. Envie o ZIP e extraia a pasta no Google Drive.');
  } catch (error) {
    setStatus(error.message || 'Não foi possível gerar o pacote.', true);
  } finally {
    generateButton.disabled = products.length === 0 || !previewsReady;
  }
});

render();

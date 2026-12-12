
function fetchJSON(){}
function viaCEP(){}
function nominatim(){}
function geocodeBR(){}
function haversine(){}
function rotaKm(){}
function calcFrete(){}

// ── CATEGORIA ICONS & CORES ──
const CAT_ICONS = {
  'Hot Dog':'🌭','Hambúrguer':'🍔','X-Tudo':'🍔','Frango':'🍗',
  'Calabresa':'🌶️','Adicionais':'➕','Batatas':'🍟','Combos':'🎁',
  'Bebidas':'🥤','PORÇOES':'🍽️','Porções':'🍽️','Outros':'🍽️'
};
const CAT_COLORS = {
  'Hot Dog':'#e65100','Hambúrguer':'#4e342e','X-Tudo':'#4e342e',
  'Frango':'#f57f17','Calabresa':'#b71c1c','Adicionais':'#546e7a',
  'Batatas':'#f9a825','Combos':'#6a1b9a','Bebidas':'#1565c0',
  'PORÇOES':'#2e7d32','Porções':'#2e7d32','Outros':'#555'
};

// ── CARRINHO ──
let carrinho = {};  // { id: { item, qtd } }
let pagamento = '';

// ── PARSER DE CSV E MAPEAMENTO ──
function parseCSVClient(str) {
  const arr = []; let quote = false;
  str = String(str || '').replace(/^\uFEFF/, '');
  const primeiraLinha = str.split(/\r\n|\n|\r/, 1)[0] || '';
  const separador = (primeiraLinha.split(';').length > primeiraLinha.split(',').length) ? ';' : ',';
  for (let row = 0, col = 0, c = 0; c < str.length; c++) {
    let cc = str[c], nc = str[c+1];
    arr[row] = arr[row] || []; arr[row][col] = arr[row][col] || '';
    if (cc == '"' && quote && nc == '"') { arr[row][col] += cc; ++c; continue; }
    if (cc == '"') { quote = !quote; continue; }
    if ((cc == separador || (separador === ';' && cc === '\t')) && !quote) { ++col; continue; }
    if (cc == '\r' && nc == '\n' && !quote) { ++row; col = 0; ++c; continue; }
    if (cc == '\n' && !quote) { ++row; col = 0; continue; }
    if (cc == '\r' && !quote) { ++row; col = 0; continue; }
    arr[row][col] += cc;
  }
  if (arr.length === 0) return [];
  const headers = arr[0].map(h => h.replace(/^\uFEFF/, '').trim());
  const json = [];
  for (let i = 1; i < arr.length; i++) {
    if (arr[i].length === 1 && arr[i][0] === '') continue;
    const obj = {};
    for (let j = 0; j < headers.length; j++) { obj[headers[j]] = (arr[i][j] || '').trim(); }
    json.push(obj);
  }
  return json;
}

function findValClient(row, keys) {
  const normalizadas = keys.map(k => k.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase());
  const k = Object.keys(row).find(key => normalizadas.includes(key.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()));
  return k ? row[k] : '';
}

function convertDriveURLClient(url) {
  if (!url || url === 'NaN' || url === 'nan') return '';
  url = url.trim();
  if (url.includes('drive.google.com')) {
    const m = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
    if (m) return 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w800';
  }
  return url;
}

function mapRowsToCardapio(rows) {
  return rows.filter(r => r.Produto || r.produto || findValClient(r, ['produto','nome']))
    .map((r, idx) => {
      const precoVal = findValClient(r, ['preco', 'preço', 'valor']);
      const precoStr = (precoVal || '0').toString().replace(',', '.').replace(/[^0-9.-]/g, '');
      const img = findValClient(r, ['imagemurl', 'imagem', 'foto', 'url']);
      const adic = findValClient(r, ['adicionais', 'adicional']);
      return {
        id: idx + 1,
        categoria:    (findValClient(r, ['categoria']) || 'Outros').toString().trim(),
        subcategoria: (findValClient(r, ['subcategoria']) || '').toString().trim(),
        nome:         (findValClient(r, ['produto', 'nome']) || '').toString().trim(),
        descricao:    (findValClient(r, ['descrição', 'descricao']) || '').toString().trim(),
        preco:        parseFloat(precoStr) || 0,
        imagem:       convertDriveURLClient(img.toString().trim()),
        temAdicionais: adic.toString().toLowerCase().trim() === 'sim'
      };
    });
}

function mapRowsToAdicionais(rows) {
  return rows.filter(r => Object.keys(r).length > 0)
    .map((r, idx) => {
      const precoVal = findValClient(r, ['preco', 'preço', 'valor']);
      const precoStr = (precoVal || '0').toString().replace(',', '.').replace(/[^0-9.-]/g, '');
      const img = findValClient(r, ['imagemurl', 'imagem', 'foto', 'url']);
      const nomePossivel = findValClient(r, ['nome', 'produto', 'adicional', 'adicionais', 'item']);
      return {
        id: idx + 1,
        nome: (nomePossivel || Object.values(r)[0] || '').toString().trim(),
        preco: parseFloat(precoStr) || 0,
        imagem: convertDriveURLClient(img.toString().trim())
      };
    }).filter(a => a.nome !== '');
}

async function carregarDadosDinamicos() {
  try {
    if (DATA_MODE === 'xlsxHosted') {
      // Busca o cardapio.xlsx hospedado junto no Netlify
      const res = await fetch('./cardapio.xlsx');
      if (!res.ok) throw new Error('Arquivo cardapio.xlsx não encontrado no servidor.');
      const buf = await res.arrayBuffer();
      const wb = XLSX.read(new Uint8Array(buf), { type: 'array' });
      const wsCardapio = wb.Sheets[wb.SheetNames[0]];
      CARDAPIO = mapRowsToCardapio(XLSX.utils.sheet_to_json(wsCardapio));
      const nomeAba = wb.SheetNames.find(n => n.toUpperCase() === 'ADICIONAIS') || (wb.SheetNames.length > 1 ? wb.SheetNames[1] : null);
      if (nomeAba) ADICIONAIS = mapRowsToAdicionais(XLSX.utils.sheet_to_json(wb.Sheets[nomeAba]));
    } else {
      // modo 'csv'
       const csvUrl = EMPRESA.csvUrl.includes('output=')
         ? EMPRESA.csvUrl
         : EMPRESA.csvUrl + (EMPRESA.csvUrl.includes('?') ? '&' : '?') + 'output=csv';
       let res;
       try {
         res = await fetch(csvUrl, { cache: 'no-store' });
       } catch (fetchError) {
         throw new Error('Não foi possível acessar a planilha. Verifique se ela foi publicada como CSV e se o link é público.');
       }
       if (!res.ok) throw new Error('CSV principal retornou HTTP ' + res.status);
       const text = await res.text();
       if (!text.trim() || text.trim().startsWith('<!DOCTYPE') || text.trim().startsWith('<html')) {
         throw new Error('O link não retornou CSV público. Publique a aba como CSV.');
       }
        CARDAPIO = mapRowsToCardapio(parseCSVClient(text));
        if (!CARDAPIO.length) throw new Error('CSV carregado, mas nenhum produto foi encontrado. Confira as colunas Produto, Categoria e Preço.');
       if (EMPRESA.csvUrlAdic) {
         const adicUrl = EMPRESA.csvUrlAdic.includes('output=')
           ? EMPRESA.csvUrlAdic
           : EMPRESA.csvUrlAdic + (EMPRESA.csvUrlAdic.includes('?') ? '&' : '?') + 'output=csv';
         const resA = await fetch(adicUrl, { cache: 'no-store' });
          if (resA.ok) ADICIONAIS = mapRowsToAdicionais(parseCSVClient(await resA.text()));
      }
    }
  } catch (e) {
    console.error(e);
      document.getElementById('menuContent').innerHTML = '<div style="text-align:center;padding:50px;color:#ef5350"><span style="font-size:2.5rem">❌</span><p style="margin-top:10px;font-weight:bold">Erro ao carregar o cardápio atualizado.</p><p style="font-size:.8rem;color:var(--text-muted)">' + esc(e.message) + '</p><p style="font-size:.8rem;color:var(--text-muted)">No Google Sheets, use Arquivo → Compartilhar → Publicar na Web → CSV. Depois gere novamente o HTML.</p></div>';
    throw e;
  }
}

// ── INICIALIZAR ──
window.addEventListener('DOMContentLoaded', async () => {
  initTheme();
  renderHeader();
  initEntrega();
  
  if (typeof DATA_MODE !== 'undefined' && DATA_MODE !== 'static') {
    document.getElementById('menuContent').innerHTML = '<div style="text-align:center;padding:50px"><span style="font-size:2.5rem">⏳</span><p style="margin-top:10px; color:var(--text-sub); font-weight:bold;">Carregando cardápio...</p></div>';
    try {
      await carregarDadosDinamicos();
    } catch(e) { return; }
  }
  
  renderCategoriaTabs();
  renderMenu(CARDAPIO);
  
  // Mostrar botão voltar ao topo no scroll
  window.addEventListener('scroll', () => {
    const btn = document.getElementById('btnTop');
    if(window.scrollY > 300) btn.classList.add('show');
    else btn.classList.remove('show');
  });
});

// ── TEMA ──
function initTheme() {
  const saved = localStorage.getItem('theme');
  if (saved === 'dark') document.body.classList.add('dark-mode');
  updateThemeIcon();
}
function toggleTheme() {
  document.body.classList.toggle('dark-mode');
  const isDark = document.body.classList.contains('dark-mode');
  localStorage.setItem('theme', isDark ? 'dark' : 'light');
  updateThemeIcon();
}
function updateThemeIcon() {
  const isDark = document.body.classList.contains('dark-mode');
  document.getElementById('themeToggle').textContent = isDark ? '☀️' : '🌙';
}


function catIcon(c) { return CAT_ICONS[c] || '🍽️'; }
function catColor(c) { return CAT_COLORS[c] || '#c62828'; }

// ── HEADER ──
  function renderHeader() {
  document.title = EMPRESA.nome + ' — Cardápio';
  document.getElementById('headerNome').textContent = EMPRESA.nome;
  document.getElementById('headerSlogan').textContent = EMPRESA.slogan;
    const logoArea = document.getElementById('headerLogoArea');
    if (EMPRESA.logo) {
    logoArea.innerHTML = '<img class="header-logo" src="' + esc(EMPRESA.logo) + '" alt="Logo" onerror="this.style.display=&apos;none&apos;">';
  } else {
    logoArea.innerHTML = '<div class="header-logo-placeholder">🍔</div>';
  }
  const meta = [];
    if (EMPRESA.endereco) meta.push('<span class="meta-item">📍 ' + esc(EMPRESA.endereco) + (EMPRESA.cidade ? ' — ' + esc(EMPRESA.cidade) : '') + '</span>');
    if (EMPRESA.whatsapp) meta.push('<span class="meta-item">📞 <a href="https://wa.me/' + esc(EMPRESA.whatsapp) + '">' + esc(formatarTel(EMPRESA.whatsapp)) + '</a></span>');
    if (EMPRESA.taxa)     meta.push('<span class="meta-item">🛵 Entrega: ' + esc(EMPRESA.taxa) + '</span>');
  else if (EMPRESA.valorKm > 0) meta.push('<span class="meta-item">🛵 Entrega: R$ ' + EMPRESA.valorKm.toFixed(2).replace('.',',') + '/km' + (EMPRESA.minimo > 0 ? ' (mín. R$ ' + EMPRESA.minimo.toFixed(2).replace('.',',') + ')' : '') + '</span>');
  else if (EMPRESA.minimo > 0) meta.push('<span class="meta-item">🛵 Entrega a partir de R$ ' + EMPRESA.minimo.toFixed(2).replace('.',',') + '</span>');
  document.getElementById('headerMeta').innerHTML = meta.join('');
  if (EMPRESA.horario) {
    const h = document.getElementById('headerHorario');
    h.textContent = '🕐 ' + EMPRESA.horario;
    h.style.display = 'block';
  }
}

function formatarTel(n) {
  if (n.length === 13) return '(' + n.slice(2,4) + ') ' + n.slice(4,9) + '-' + n.slice(9);
  if (n.length === 11) return '(' + n.slice(0,2) + ') ' + n.slice(2,7) + '-' + n.slice(7);
  return n;
}

// ── CATEGORIA TABS ──
  function renderCategoriaTabs() {
    const cats = [...new Set(CARDAPIO.map(i => i.categoria))];
    const nav = document.getElementById('catNav');
    nav.innerHTML = cats.map(c =>
    '<button class="cat-tab" data-cat="' + esc(c) + '" onclick="scrollTocat(\'cat_' + c.replace(/[^a-z0-9]/gi,'_') + '\')">' +
    catIcon(c) + ' ' + esc(c) + '</button>'
    ).join('');
  }

function scrollTocat(id) {
  const el = document.getElementById(id);
  if (!el) return;
  const offset = document.getElementById('catNav').offsetHeight + document.querySelector('.search-bar').offsetHeight + 8;
  window.scrollTo({ top: el.offsetTop - offset, behavior: 'smooth' });
}

// ── RENDER MENU ──
function renderMenu(items) {
  const container = document.getElementById('menuContent');
  const cats = [...new Set(items.map(i => i.categoria))];

  if (items.length === 0) {
    container.innerHTML = '<div class="empty-state"><div class="icon">🔍</div><p>Nenhum item encontrado.</p></div>';
    return;
  }

  container.innerHTML = '';
  cats.forEach(cat => {
    const catItems = items.filter(i => i.categoria === cat);
    const secId = 'cat_' + cat.replace(/[^a-z0-9]/gi,'_');
    const color = catColor(cat);
    const icon  = catIcon(cat);

    const sec = document.createElement('div');
    sec.className = 'cat-section';
    sec.id = secId;

    let cardsHTML = catItems.map(item => {
      // Always render placeholder behind; image floats on top absolutely
      const placeholderHTML = '<div class="img-placeholder" style="background:' + color + '"><span>' + icon + '</span></div>';
      const imgTag = item.imagem
        ? '<img src="' + esc(item.imagem) + '" alt="" loading="lazy" onerror="this.style.display=&apos;none&apos;">' 
        : '';
      const imgHTML = placeholderHTML + imgTag;

      let btnAdic = '';
      if (item.temAdicionais) {
        btnAdic = '<button class="btn-escolher-adic" onclick="abrirModalAdicPorId(' + item.id + ')">➕ Extras</button>';
      }

      return '<div class="item-card">' +
        '<div class="item-img">' + imgHTML + '</div>' +
        '<div class="item-body">' +
          (item.subcategoria ? '<div class="item-sub">' + esc(item.subcategoria) + '</div>' : '<div class="item-sub">&nbsp;</div>') +
          '<div class="item-nome">' + esc(item.nome) + '</div>' +
          '<div class="item-desc">' + (item.descricao && item.descricao !== '-' ? esc(item.descricao) : '&nbsp;') + '</div>' +
          '<div class="item-footer">' +
            '<span class="item-preco">R$ ' + item.preco.toFixed(2).replace('.',',') + '</span>' +
            '<div class="item-actions">' +
              btnAdic +
              '<div class="qty-ctrl" id="q' + item.id + '">' +
                '<button class="qty-btn" onclick="removerItem(' + item.id + ')">−</button>' +
                '<span class="qty-num" id="n' + item.id + '">0</span>' +
                '<button class="qty-btn add" onclick="adicionarItem(' + item.id + ')">+</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
    }).join('');

    sec.innerHTML =
      '<div class="cat-header">' +
        '<span class="icon">' + icon + '</span>' +
        '<h2>' + esc(cat) + '</h2>' +
        '<span class="cat-badge">' + catItems.length + '</span>' +
      '</div>' +
      '<div class="items-grid">' + cardsHTML + '</div>';

    container.appendChild(sec);
  });

  // Highlight active tab on scroll
  setupScrollSpy();
}

function esc(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

// ── BUSCA ──
function filtrarItens(q) {
  if (!q.trim()) { renderMenu(CARDAPIO); return; }
  const t = q.toLowerCase();
  const filtered = CARDAPIO.filter(i =>
    i.nome.toLowerCase().includes(t) ||
    (i.descricao && i.descricao.toLowerCase().includes(t)) ||
    i.categoria.toLowerCase().includes(t)
  );
  renderMenu(filtered);
  // Restore quantities in UI
  Object.values(carrinho).forEach(({ item, qtd }) => {
    const nel = document.getElementById('n' + item.id);
    const qel = document.getElementById('q' + item.id);
    if (nel) { nel.textContent = qtd; if (qtd > 0) qel && qel.classList.add('active'); }
  });
}

// ── CARRINHO LOGIC ──
let modalItemAtual = null;

function getQtdItem(id) {
  return Object.values(carrinho)
    .filter(c => c.item.id === id)
    .reduce((s, c) => s + c.qtd, 0);
}

function adicionarItem(id) {
  const item = CARDAPIO.find(i => i.id === id);
  if (!item) return;
  adicionarCartId(id + '_none', item, []);
}

function abrirModalAdicPorId(id) {
  const item = CARDAPIO.find(i => i.id === id);
  if (item && ADICIONAIS && ADICIONAIS.length > 0) {
    abrirModalAdic(item);
  }
}

function adicionarCartId(cartId, item, adicionais) {
  if (!carrinho[cartId]) carrinho[cartId] = { item, qtd: 0, adicionais: adicionais };
  carrinho[cartId].qtd++;
  atualizarUI(item.id);
  atualizarCartBar();
}

function removerItem(id) {
  const chaves = Object.keys(carrinho).filter(k => carrinho[k].item.id === id);
  if (chaves.length === 0) return;
  const lastKey = chaves[chaves.length - 1]; // remove a última instância adicionada
  removerCartId(lastKey);
}

function removerCartId(cartId) {
  if (!carrinho[cartId]) return;
  const itemId = carrinho[cartId].item.id;
  carrinho[cartId].qtd--;
  if (carrinho[cartId].qtd === 0) delete carrinho[cartId];
  atualizarUI(itemId);
  atualizarCartBar();
}

function atualizarUI(id) {
  const nel = document.getElementById('n' + id);
  const qel = document.getElementById('q' + id);
  const qtd = getQtdItem(id);
  if (nel) nel.textContent = qtd;
  if (qel) { qtd > 0 ? qel.classList.add('active') : qel.classList.remove('active'); }
}

function calcTotalItem(c) {
  let val = c.item.preco;
  c.adicionais.forEach(a => val += a.preco);
  return val * c.qtd;
}

function atualizarCartBar() {
  const items = Object.values(carrinho);
  const totalQtd = items.reduce((s,v) => s + v.qtd, 0);
  const totalVal = items.reduce((s,v) => s + calcTotalItem(v), 0);
  const bar = document.getElementById('cartBar');
  document.getElementById('cartCount').textContent = totalQtd > 0 ? totalQtd + ' ' + (totalQtd === 1 ? 'item' : 'itens') + ' no carrinho' : 'Carrinho vazio';
  document.getElementById('cartTotal').textContent = 'R$ ' + totalVal.toFixed(2).replace('.',',');
  if (totalQtd > 0) {
    bar.classList.remove('empty');
    bar.classList.remove('pulse');
    void bar.offsetWidth; // trigger reflow
    bar.classList.add('pulse');
  } else {
    bar.classList.add('empty');
  }
}

// ── MODAL ADICIONAIS ──
function abrirModalAdic(item) {
  modalItemAtual = item;
  document.getElementById('adicTitle').textContent = 'Adicionais para ' + item.nome;
  const list = document.getElementById('adicList');
  list.innerHTML = ADICIONAIS.map(a => {
    return '<div class="adic-item">' +
      '<div class="adic-item-info">' +
        (a.imagem ? '<img src="'+esc(a.imagem)+'" class="adic-item-img" onerror="this.outerHTML=\'<div class=\\"adic-item-img\\" style=\\"background:#ddd\\"></div>\';">' : '<div class="adic-item-img" style="background:#ddd"></div>') +
        '<div>' +
          '<div class="adic-item-name">' + esc(a.nome) + '</div>' +
          (a.preco > 0 ? '<div class="adic-item-price">+ R$ ' + a.preco.toFixed(2).replace('.',',') + '</div>' : '') +
        '</div>' +
      '</div>' +
      '<input type="checkbox" class="adic-checkbox" value="' + a.id + '">' +
    '</div>';
  }).join('');
  document.getElementById('modalAdic').classList.add('show');
}

function fecharModalAdic() {
  document.getElementById('modalAdic').classList.remove('show');
  modalItemAtual = null;
}

function confirmarAdicionais() {
  if (!modalItemAtual) return;
  const checks = document.querySelectorAll('.adic-checkbox:checked');
  const adics = Array.from(checks).map(c => ADICIONAIS.find(a => a.id == c.value));
  
  // Create a unique cart key based on item id and selected additionals ids
  const adicKeys = adics.map(a => a.id).sort().join('-');
  const cartId = modalItemAtual.id + '_' + (adicKeys || 'none');
  
  adicionarCartId(cartId, modalItemAtual, adics);
  fecharModalAdic();
}

// ── SCROLL SPY ──
function setupScrollSpy() {
  const cats = [...new Set(CARDAPIO.map(i => i.categoria))];
  const observer = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        const cat = e.target.querySelector('.cat-header h2').textContent;
        document.querySelectorAll('.cat-tab').forEach(t => t.classList.remove('active'));
        const tab = document.querySelector('[data-cat="' + cat + '"]');
        if (tab) { tab.classList.add('active'); tab.scrollIntoView({ inline:'nearest', behavior:'smooth' }); }
      }
    });
  }, { threshold: 0.3 });
  document.querySelectorAll('.cat-section').forEach(s => observer.observe(s));
}

// ── MODAL CARRINHO ──
function abrirModal() {
  if (Object.keys(carrinho).length === 0) { alert('Seu carrinho está vazio!'); return; }
  mudarStep(1);
  renderResumo();
  document.getElementById('modalOverlay').classList.add('open');
  document.body.style.overflow = 'hidden';
}

function fecharModal() {
  document.getElementById('modalOverlay').classList.remove('open');
  document.body.style.overflow = '';
}

function fecharModalFora(e) {
  if (e.target === document.getElementById('modalOverlay')) fecharModal();
}

function mudarStep(n) {
  if (n === 3 && !validarStep2()) n = 2;
  [1,2,3].forEach(i => {
    document.getElementById('panel' + i).classList.toggle('active', i === n);
    document.getElementById('tab'   + i).classList.toggle('active', i === n);
  });
  if (n === 1) renderResumo();
  if (n === 3) renderFinalResumo();
}

// ── RESUMO CARRINHO ──
function renderResumo() {
  const list = document.getElementById('resumoList');
  const items = Object.keys(carrinho).map(k => ({ cartId: k, ...carrinho[k] }));
  if (items.length === 0) { list.innerHTML = '<p style="color:#aaa;text-align:center;font-size:0.85rem">Nenhum item.</p>'; return; }
  let total = 0;
  list.innerHTML = items.map(c => {
    const sub = calcTotalItem(c);
    total += sub;
    const adicNames = c.adicionais.length > 0 ? '<div style="font-size:0.75rem;color:var(--text-sub);margin-top:2px;">+ ' + c.adicionais.map(a=>esc(a.nome)).join(', ') + '</div>' : '';
    return '<div class="resumo-item" style="flex-wrap:wrap;">' +
      '<div style="flex:1;min-width:150px;">' +
        '<div class="resumo-nome">' + esc(c.item.nome) + '</div>' + adicNames +
      '</div>' +
      '<div class="resumo-ctrl">' +
        '<button class="resumo-btn" onclick="removerCartIdModal(\'' + c.cartId + '\')">−</button>' +
        '<span class="resumo-qtd">' + c.qtd + '</span>' +
        '<button class="resumo-btn" onclick="adicionarCartIdModal(\'' + c.cartId + '\')">+</button>' +
      '</div>' +
      '<span class="resumo-sub">R$ ' + sub.toFixed(2).replace('.',',') + '</span>' +
    '</div>';
  }).join('');
  document.getElementById('resumoTotal').textContent = 'R$ ' + total.toFixed(2).replace('.',',');
}

function adicionarCartIdModal(cartId) { adicionarCartId(cartId, carrinho[cartId].item, carrinho[cartId].adicionais); renderResumo(); }
function removerCartIdModal(cartId)   { removerCartId(cartId);   renderResumo(); }

function renderFinalResumo() {
  const items = Object.values(carrinho);
  let total = 0;
  document.getElementById('finalResumo').innerHTML = items.map(c => {
    const sub = calcTotalItem(c); total += sub;
    const adicNames = c.adicionais.length > 0 ? '<div style="font-size:0.75rem;color:#777;padding-left:15px;">+ ' + c.adicionais.map(a=>esc(a.nome)).join(', ') + '</div>' : '';
    return '<div style="margin-bottom:6px;">' +
      '<div style="display:flex;justify-content:space-between;font-size:0.83rem">' +
        '<span>' + c.qtd + 'x ' + esc(c.item.nome) + '</span>' +
        '<span style="font-weight:700;color:#555">R$ ' + sub.toFixed(2).replace('.',',') + '</span>' +
      '</div>' + adicNames +
    '</div>';
  }).join('');
  if (modoEntrega === 'entrega' && FRETE_ATIVO && frete.calculado) {
    document.getElementById('finalResumo').innerHTML += '<div style="display:flex;justify-content:space-between;font-size:0.83rem;margin-top:6px;padding-top:6px;border-top:1px dashed var(--border-dark)"><span>🛵 Entrega' + (frete.aCombinar ? '' : ' (' + fmtKm(frete.km) + ' km)') + '</span><span style="font-weight:700">' + (frete.aCombinar ? 'a combinar' : fmtMoeda(frete.taxa)) + '</span></div>';
  } else if (modoEntrega === 'retirada') {
    document.getElementById('finalResumo').innerHTML += '<div style="display:flex;justify-content:space-between;font-size:0.83rem;margin-top:6px;padding-top:6px;border-top:1px dashed var(--border-dark)"><span>🏪 Retirada no local</span><span style="font-weight:700">Grátis</span></div>';
  }
  document.getElementById('finalTotal').textContent = 'R$ ' + (total + taxaAtual()).toFixed(2).replace('.',',');
}

// ── PAGAMENTO ──
function selecionarPag(tipo) {
  pagamento = tipo;
  ['dinheiro','credito','debito','pix'].forEach(t => {
    document.getElementById('pag-' + t).classList.toggle('selected', t === tipo);
  });
  document.getElementById('trocoBox').style.display = tipo === 'dinheiro' ? 'block' : 'none';
  const pixBox = document.getElementById('pixBox');
  if (tipo === 'pix' && EMPRESA.pix) {
    pixBox.style.display = 'block';
    document.getElementById('pixChave').textContent = EMPRESA.pix;
    document.getElementById('pixNome').textContent  = EMPRESA.pixNome ? 'Titular: ' + EMPRESA.pixNome : '';
  } else {
    pixBox.style.display = 'none';
  }
}

// ── APTO TOGGLE ──
function toggleApto(on) {
  document.getElementById('aptoFields').classList.toggle('show', on);
}

// ── MASK CEP ──
function maskCep(el) {
  let v = el.value.replace(/\D/g,'');
  if (v.length > 5) v = v.slice(0,5) + '-' + v.slice(5,8);
  el.value = v;
}

// ── ENTREGA / FRETE (rota por CEP) ──
const FRETE_ATIVO = (EMPRESA.valorKm > 0 || EMPRESA.minimo > 0);
let modoEntrega = 'entrega';
let frete = { calculado:false, calculando:false, taxa:0, km:0, estimado:false, fora:false, aCombinar:false, erro:'' };
let empCoord = (EMPRESA.lat && EMPRESA.lng) ? { lat: EMPRESA.lat, lng: EMPRESA.lng } : null;
let cliUF = '';
let calcSeq = 0;
let calcTimer = null;

function val(id) { return document.getElementById(id).value.trim(); }
function cepDigitos() { return document.getElementById('fCep').value.replace(/\D/g,''); }
function fmtMoeda(n) { return 'R$ ' + n.toFixed(2).replace('.',','); }
function fmtKm(n) { return n.toFixed(1).replace('.',','); }
function taxaAtual() {
  return (modoEntrega === 'entrega' && FRETE_ATIVO && frete.calculado && !frete.aCombinar) ? frete.taxa : 0;
}

function initEntrega() {
  if (EMPRESA.retirada === false) document.getElementById('modoEntrega').style.display = 'none';
  const loja = [EMPRESA.endereco, EMPRESA.cidade].filter(Boolean).join(' — ');
  document.getElementById('retiradaInfo').innerHTML = '🏪 <b>Retire seu pedido na loja</b><br>' + esc(loja || 'Endereço da loja') + '<br><span>Sem taxa de entrega.</span>';
  renderFreteBox();
}

function setModoEntrega(m) {
  modoEntrega = m;
  document.getElementById('modoBtnEntrega').classList.toggle('active', m === 'entrega');
  document.getElementById('modoBtnRetirada').classList.toggle('active', m === 'retirada');
  document.getElementById('enderecoBox').style.display = m === 'entrega' ? 'block' : 'none';
  document.getElementById('retiradaInfo').style.display = m === 'retirada' ? 'block' : 'none';
  renderFreteBox();
  if (m === 'entrega' && FRETE_ATIVO && !frete.calculado && cepDigitos().length === 8) agendarCalculo(0);
}

function onCepInput(el) {
  maskCep(el);
  const d = cepDigitos();
  if (d.length === 8) { buscarCepCliente(d); }
  else { document.getElementById('cepStatus').textContent = ''; invalidarFrete(); }
}

function invalidarFrete() {
  calcSeq++;
  clearTimeout(calcTimer);
  frete = { calculado:false, calculando:false, taxa:0, km:0, estimado:false, fora:false, aCombinar:false, erro:'' };
  renderFreteBox();
}

async function buscarCepCliente(d) {
  const st = document.getElementById('cepStatus');
  st.textContent = '🔎 Buscando CEP…';
  const r = await viaCEP(d);
  if (cepDigitos() !== d) return;
  if (!r) { st.textContent = '⚠️ CEP não localizado — preencha o endereço manualmente.'; agendarCalculo(300); return; }
  if (r.rua) document.getElementById('fRua').value = r.rua;
  if (r.bairro) document.getElementById('fBairro').value = r.bairro;
  document.getElementById('fCidade').value = r.cidade || '';
  cliUF = r.uf || '';
  st.textContent = '✅ ' + [r.rua, r.bairro, (r.cidade || '') + '/' + (r.uf || '')].filter(Boolean).join(' — ');
  if (!val('fNumero')) document.getElementById('fNumero').focus();
  agendarCalculo(300);
}

function agendarCalculo(delay) {
  invalidarFrete();
  if (!FRETE_ATIVO || modoEntrega !== 'entrega') return;
  if (cepDigitos().length !== 8) return;
  frete.calculando = true;
  renderFreteBox();
  calcTimer = setTimeout(calcularEntrega, delay === undefined ? 900 : delay);
}

async function calcularEntrega() {
  if (!FRETE_ATIVO || modoEntrega !== 'entrega') return;
  const cep = cepDigitos();
  if (cep.length !== 8) { renderFreteBox(); return; }
  const seq = ++calcSeq;
  frete = { calculado:false, calculando:true, taxa:0, km:0, estimado:false, fora:false, aCombinar:false, erro:'' };
  renderFreteBox();
  try {
    if (!empCoord) {
      empCoord = await geocodeBR({ rua:EMPRESA.rua, numero:EMPRESA.numero, bairro:EMPRESA.bairro, cidade:EMPRESA.cidadeNome, uf:EMPRESA.uf, cep:EMPRESA.cep });
    }
    if (!empCoord) throw new Error('Não foi possível localizar o endereço da loja no mapa.');
    const dest = await geocodeBR({ rua:val('fRua'), numero:val('fNumero'), bairro:val('fBairro'), cidade:val('fCidade') || EMPRESA.cidadeNome, uf:cliUF || EMPRESA.uf, cep:cep });
    if (seq !== calcSeq) return;
    if (!dest) throw new Error('Não encontramos esse endereço no mapa. Confira o CEP e o número.');
    const rota = await rotaKm(empCoord, dest);
    if (seq !== calcSeq) return;
    const f = calcFrete(rota.km, { valorKm:EMPRESA.valorKm, minimo:EMPRESA.minimo, raio:EMPRESA.raio });
    frete = {
      calculado:true, calculando:false, taxa:f.taxa, km:rota.km, minAplicado:f.minAplicado,
      estimado: !!rota.estimado || dest.precisao === 'bairro' || dest.precisao === 'cep',
      fora:f.fora, aCombinar:false, erro:''
    };
  } catch (e) {
    if (seq !== calcSeq) return;
    frete = { calculado:false, calculando:false, taxa:0, km:0, estimado:false, fora:false, aCombinar:false, erro:(e && e.message) || 'Falha ao calcular a entrega.' };
  }
  renderFreteBox();
}

function taxaACombinar() {
  frete = { calculado:true, calculando:false, taxa:0, km:0, estimado:false, fora:false, aCombinar:true, erro:'' };
  renderFreteBox();
}

function renderFreteBox() {
  const box = document.getElementById('freteBox');
  if (!box) return;
  if (modoEntrega !== 'entrega' || !FRETE_ATIVO) { box.style.display = 'none'; return; }
  box.style.display = 'block';
  let h;
  const regra = 'R$ ' + (EMPRESA.valorKm || 0).toFixed(2).replace('.',',') + ' por km' + (EMPRESA.minimo > 0 ? ' • mínimo R$ ' + EMPRESA.minimo.toFixed(2).replace('.',',') : '');
  if (frete.calculando) {
    h = '<div class="frete-line"><span class="spin"></span> Calculando a rota até você…</div>';
  } else if (frete.calculado && frete.aCombinar) {
    h = '<div class="frete-ok"><div class="frete-row"><span>🛵 Taxa de entrega</span><b>A combinar no WhatsApp</b></div></div>';
  } else if (frete.calculado && frete.fora) {
    h = '<div class="frete-bad">🚫 Fora da área de entrega: ' + fmtKm(frete.km) + ' km (máximo ' + fmtKm(EMPRESA.raio) + ' km). Escolha “Retirar no local”.</div>';
  } else if (frete.calculado) {
    h = '<div class="frete-ok">' +
      '<div class="frete-row"><span>🛣️ Distância de carro' + (frete.estimado ? ' (aprox.)' : '') + '</span><b>' + fmtKm(frete.km) + ' km</b></div>' +
      '<div class="frete-row"><span>🛵 Taxa de entrega</span><b>' + fmtMoeda(frete.taxa) + '</b></div>' +
      '<div class="frete-note">' + (frete.minAplicado ? 'Aplicado o valor mínimo da corrida. ' : '') + regra + '</div></div>';
  } else if (frete.erro) {
    h = '<div class="frete-bad">⚠️ ' + esc(frete.erro) + '</div>' +
      '<div class="frete-actions"><button type="button" class="frete-btn" onclick="calcularEntrega()">🔄 Tentar novamente</button>' +
      '<button type="button" class="frete-btn alt" onclick="taxaACombinar()">Combinar taxa no WhatsApp</button></div>';
  } else {
    h = '<div class="frete-hint">📍 Informe o CEP e o número para calcular a taxa de entrega automaticamente.<br>' + regra + '</div>';
  }
  box.innerHTML = h;
}

// ── VALIDAR STEP 2 ──
function validarStep2() {
  const req = { fNome:'Nome', fTelefone:'Telefone' };
  if (modoEntrega === 'entrega') {
    if (FRETE_ATIVO) req.fCep = 'CEP';
    req.fRua = 'Rua'; req.fNumero = 'Número'; req.fBairro = 'Bairro';
  }
  for (const [id, label] of Object.entries(req)) {
    if (!document.getElementById(id).value.trim()) {
      alert('Preencha o campo: ' + label);
      document.getElementById(id).focus();
      return false;
    }
  }
  if (modoEntrega === 'entrega' && FRETE_ATIVO) {
    if (cepDigitos().length !== 8) { alert('Informe um CEP válido (8 dígitos).'); document.getElementById('fCep').focus(); return false; }
    if (frete.calculando) { alert('Aguarde, estamos calculando a taxa de entrega…'); return false; }
    if (!frete.calculado) { calcularEntrega(); alert('Calculando a taxa de entrega. Confira o valor e continue.'); return false; }
    if (frete.fora) { alert('Endereço fora da área de entrega. Escolha “Retirar no local”.'); return false; }
  }
  return true;
}

// ── ENVIAR PEDIDO ──
function enviarPedido() {
  if (!pagamento) { alert('Selecione a forma de pagamento!'); return; }
  if (Object.keys(carrinho).length === 0) { alert('Carrinho vazio!'); return; }

  const nome    = document.getElementById('fNome').value.trim();
  const tel     = document.getElementById('fTelefone').value.trim();
  const rua     = document.getElementById('fRua').value.trim();
  const num     = document.getElementById('fNumero').value.trim();
  const bairro  = document.getElementById('fBairro').value.trim();
  const cep     = document.getElementById('fCep').value.trim();
  const bloco   = document.getElementById('fBloco').value.trim();
  const andar   = document.getElementById('fAndar').value.trim();
  const apto    = document.getElementById('fApto').value.trim();
  const ref     = document.getElementById('fRef').value.trim();
  const obs     = document.getElementById('fObs').value.trim();
  const troco   = document.getElementById('fTroco').value.trim();
  const isApto  = document.getElementById('aptoToggle').checked;

  if (!validarStep2()) { mudarStep(2); return; }

  const pagLabels = { dinheiro:'Dinheiro', credito:'Cartão de Crédito', debito:'Cartão de Débito', pix:'PIX' };
  const pagLabel  = pagLabels[pagamento] || pagamento;

  const items = Object.values(carrinho);
  let total = 0;

  let msg = '🛒 *NOVO PEDIDO — ' + EMPRESA.nome.toUpperCase() + '* 🛒\n\n';
  msg += '📋 *ITENS DO PEDIDO:*\n';
  items.forEach(c => {
    const sub = calcTotalItem(c); total += sub;
    msg += '🔹 ' + c.qtd + 'x *' + c.item.nome + '* — R$ ' + sub.toFixed(2).replace('.',',') + '\n';
    if (c.adicionais && c.adicionais.length > 0) {
      msg += '   ➕ _Adicionais: ' + c.adicionais.map(a => a.nome).join(', ') + '_\n';
    }
  });
  const taxaMsg = taxaAtual();
  if (modoEntrega === 'entrega' && FRETE_ATIVO) {
    msg += '\n🧾 Subtotal: R$ ' + total.toFixed(2).replace('.',',');
    msg += frete.aCombinar ? '\n🛵 Taxa de entrega: *a combinar*' : '\n🛵 Taxa de entrega: R$ ' + taxaMsg.toFixed(2).replace('.',',');
  }
  msg += '\n💰 *TOTAL DO PEDIDO: R$ ' + (total + taxaMsg).toFixed(2).replace('.',',') + '*' + (frete.aCombinar && modoEntrega === 'entrega' ? ' (sem entrega)' : '') + '\n';
  msg += '\n➖ ➖ ➖ ➖ ➖ ➖ ➖ ➖ ➖\n\n';
  msg += '👤 *DADOS DO CLIENTE*\n';
  msg += '👤 Nome: ' + nome + '\n';
  msg += '📞 Telefone: ' + tel + '\n\n';
  if (modoEntrega === 'retirada') {
    msg += '🏪 *RETIRADA NO LOCAL*\n';
    msg += '📍 ' + [EMPRESA.endereco, EMPRESA.cidade].filter(Boolean).join(' — ') + '\n';
  } else {
  msg += '📍 *ENDEREÇO DE ENTREGA*\n';
  msg += '🏠 Rua: ' + rua + ', ' + num + '\n';
  msg += '🏘️ Bairro: ' + bairro + '\n';
  if (cep)   msg += '📮 CEP: ' + cep + '\n';
  if (isApto) {
    msg += '🏢 Condomínio/Apto:\n';
    if (bloco) msg += '  • Bloco: ' + bloco + '\n';
    if (andar) msg += '  • Andar: ' + andar + '\n';
    if (apto)  msg += '  • Apto: ' + apto + '\n';
  }
  if (ref)   msg += '📌 Ref: ' + ref + '\n';
  const cidadeCli = document.getElementById('fCidade').value.trim();
  if (cidadeCli) msg += '🏙️ Cidade: ' + cidadeCli + '\n';
  if (FRETE_ATIVO && frete.calculado && !frete.aCombinar) msg += '🛣️ Distância: ' + fmtKm(frete.km) + ' km' + (frete.estimado ? ' (aprox.)' : '') + '\n';
  msg += '🗺️ Mapa: https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([rua + ', ' + num, bairro, cidadeCli, cep].filter(Boolean).join(', ')) + '\n';
  }
  msg += '\n💳 *FORMA DE PAGAMENTO*\n';
  msg += '💵 Tipo: *' + pagLabel + '*\n';
  if (pagamento === 'dinheiro' && troco) msg += '🪙 Troco para: R$ ' + troco + '\n';
  if (pagamento === 'pix') msg += '📱 PIX Loja: ' + (EMPRESA.pix || '—') + '\n⚠️ _Lembrete: Enviar comprovante!_\n';
  if (obs)   msg += '\n📝 *OBSERVAÇÕES:*\n_' + obs + '_\n';

  let fone = (EMPRESA.whatsapp || '').replace(/\D/g, '');
  if (fone.length === 10 || fone.length === 11) {
    fone = '55' + fone;
  }
  window.open('https://web.whatsapp.com/send?phone=' + fone + '&text=' + encodeURIComponent(msg), '_blank');
}

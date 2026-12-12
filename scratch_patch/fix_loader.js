const fs = require('fs');
const p = 'i:\\GERADOR DE CARDAPIO ONLINE - Copia\\gerador_cardapio online.html';
const raw = fs.readFileSync(p, 'utf8');
const nl = raw.includes('\r\n') ? '\r\n' : '\n';
const L = raw.split(/\r?\n/);
if (!L[1819].includes('for (let i = 0; i')) throw new Error('bad start anchor: ' + L[1819]);
if (L[1852].trim() !== '} catch (e) {') throw new Error('bad end anchor: ' + L[1852]);
const neu = `  for (let i = 0; i < tentativas.length; i++) {
    try {
      const r = await fetch(tentativas[i], { cache: 'no-store' });
      if (!r.ok) { ultimoErro = new Error('HTTP ' + r.status); continue; }
      const t = await r.text();
      const ini = t.trim().slice(0, 15).toLowerCase();
      if (!t.trim() || ini.indexOf('<!doctype') === 0 || ini.indexOf('<html') === 0) { ultimoErro = new Error('O link não retornou CSV público.'); continue; }
      return t;
    } catch (e) { ultimoErro = e; }
  }
  throw new Error('Não foi possível acessar a planilha. Verifique se ela está compartilhada como "Qualquer pessoa com o link" ou publicada na web como CSV.' + (ultimoErro && ultimoErro.message ? ' (' + ultimoErro.message + ')' : ''));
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
      const text = await buscarCSVTexto(EMPRESA.csvUrl);
      CARDAPIO = mapRowsToCardapio(parseCSVClient(text));
      if (!CARDAPIO.length) throw new Error('CSV carregado, mas nenhum produto foi encontrado. Confira as colunas Produto, Categoria e Preço.');
      if (EMPRESA.csvUrlAdic) {
        try { ADICIONAIS = mapRowsToAdicionais(parseCSVClient(await buscarCSVTexto(EMPRESA.csvUrlAdic))); } catch (_) { ADICIONAIS = []; }
      }
    }`.split('\n');
L.splice(1819, 1852 - 1819, ...neu);
fs.writeFileSync(p, L.join(nl));
console.log('ok', L.length);

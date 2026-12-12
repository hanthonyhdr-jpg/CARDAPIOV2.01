# Plano — Correção dos Adicionais no Cardápio (CSV)

**Data:** 2026-10-29
**Arquivos-alvo:** `public/index.html` + `gerador_cardapio online.html` (sincronizados)

## Diagnóstico

1. Todos os 51 produtos no SQLite estão com `tem_adicionais = 0`, mesmo tendo
   `Adicionais = SIM` em 24 deles na Google Sheet (origem provável: importação
   de `produtos.csv`/`adicionais.csv`, que não têm a coluna preenchida).
2. A geração ignora a planilha: com `modo_dados = 'csv'` mas produtos carregados
   no editor, o gerador cai em modo **static** (`public/index.html:1789`) e embute
   os dados do banco com flag `0`.
3. Sem a flag, o botão "➕ Extras" não renderiza (`public/index.html:2782`).
4. Mesmo com o botão, a lista estaria vazia: tabela `adicionais` vazia e
   `csv_url_adicionais` em branco no cardápio id=2.
5. Bugs secundários: `abrirModalAdicPorId` definida 2x; erros do CSV de
   adicionais engolidos em silêncio; regra da coluna "Adicionais" inconsistente
   (alguns caminhos exigem "sim", outros aceitam qualquer valor).

## Alterações

### 1. Priorizar CSV ao vivo na geração
- `public/index.html:1789` e `gerador_cardapio online.html:1845`:
  `} else if (modoAtual === 'csv' && !cardapioData.length) {`
  → usar a condição `temCsv` (já calculada em `gerarCardapio`) para gerar como
  CSV dinâmico sempre que o modo for csv e houver URL.
- Efeito: o HTML gerado busca produtos e adicionais ao vivo da planilha (lê os
  `SIM`) em vez de embutir o banco com flag `0`.

### 2. Unificar regra estrita "sim" em todos os caminhos
Padrão único: `String(v ?? '').toLowerCase().trim() === 'sim'`.
- `public/index.html:607` e `:1501` (hoje `!!findValLocal(...)`) → estrito.
- `gerador_cardapio online.html:629, 1331, 1527, 1694, 2639`
  (hoje `=== 'sim' || !!adic` / `temAdic || !!adic`) → remover o `|| !!...`.
- `public` linhas 1328, 1644, 2575 já são estritas — manter.

### 3. Remover a duplicata de `abrirModalAdicPorId`
- Apagar a primeira definição (guardada): `public/index.html:2903` e
  `gerador_cardapio online.html:2922`.
- Manter a segunda (sem guarda), que mostra "Nenhum adicional disponível"
  quando a lista é vazia.
- Verificação: exatamente 1 ocorrência de `function abrirModalAdicPorId` por arquivo.

### 4. Parar de engolir erros dos adicionais
- `catch (_) { ADICIONAIS = [] }` (`public:2649`, `gerador:2713`) →
  `catch (e) { ADICIONAIS = []; console.warn('[adicionais] falha ao carregar:', e.message); }`.
- Catch vazio no editor `testarCSVOnline` (`public:1514`, equivalente no gerador) →
  sinalizar no status: "⚠️ adicionais não puderam ser carregados".

### 5. Conectar a planilha de adicionais (ação do usuário, interface)
- No editor, preencher o campo de link dos adicionais com:
  `https://docs.google.com/spreadsheets/d/1aC69SpGIEBUPbo5TTyc0vaOxStNqCNypNaQJhsR5Hkg/edit?gid=1884732677`
- Conectar (status deve mostrar "51 produtos + 12 adicionais") e clicar em
  **Salvar no banco** (grava `csv_url_adicionais` no cardápio id=2).

## Verificação
- Grep: `function abrirModalAdicPorId` = 1× por arquivo; nenhum
  `!!findValLocal(...'adicionais'` ou `|| !!adic` restante.
- Teste manual: gerar HTML novo → lanches com "➕ Extras" → modal lista os
  12 adicionais → carrinho soma → mensagem do pedido inclui os adicionais.

## Fora do escopo (decisões do usuário)
- Sem reparo dos `tem_adicionais=0` no banco (modo static depende de
  reimportar a planilha).
- Regra da coluna "Adicionais" permanece estrita (só "sim" conta).
- Cardápio "Erick Lanches - Oficial" (static) não usa CSV.

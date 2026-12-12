# Plano do Banco de Dados

## Objetivo

Criar uma estrutura para salvar as informações de cada cliente e seus respectivos cardápios, permitindo editar, duplicar e gerar novamente os cardápios no futuro.

Este arquivo é apenas um plano. Nenhuma implementação de banco de dados foi realizada.

## Arquitetura Recomendada

- Interface atual: HTML, CSS e JavaScript.
- Backend: Node.js com Express.
- Banco inicial: SQLite.
- Biblioteca SQLite sugerida: `better-sqlite3`.
- Comunicação: API HTTP em JSON.
- Hospedagem inicial possível: servidor Node.js com volume persistente.

## Estrutura de Pastas Planejada

```text
gerador/
├── public/
│   └── gerador_cardapio online.html
├── server.js
├── database.sqlite
├── schema.sql
├── package.json
└── backups/
```

## Tabelas

### clientes

Armazena os dados principais de cada cliente ou estabelecimento.

| Campo | Tipo | Observação |
|---|---|---|
| `id` | INTEGER | Chave primária |
| `nome` | TEXT | Nome do responsável ou estabelecimento |
| `email` | TEXT | Opcional; pode ser usado para login |
| `whatsapp` | TEXT | Telefone de contato |
| `criado_em` | TEXT | Data de criação |
| `atualizado_em` | TEXT | Data da última alteração |

### cardapios

Armazena as configurações de cada cardápio.

| Campo | Tipo | Observação |
|---|---|---|
| `id` | INTEGER | Chave primária |
| `cliente_id` | INTEGER | Relacionamento com `clientes` |
| `nome` | TEXT | Nome do estabelecimento |
| `slogan` | TEXT | Slogan ou subtítulo |
| `logo` | TEXT | URL ou imagem codificada |
| `cor` | TEXT | Cor principal |
| `endereco` | TEXT | Endereço da empresa |
| `cep` | TEXT | CEP da empresa |
| `rua` | TEXT | Rua ou avenida |
| `numero` | TEXT | Número |
| `bairro` | TEXT | Bairro |
| `cidade` | TEXT | Cidade |
| `uf` | TEXT | Estado |
| `latitude` | REAL | Coordenada geográfica |
| `longitude` | REAL | Coordenada geográfica |
| `whatsapp` | TEXT | WhatsApp para receber pedidos |
| `pix` | TEXT | Chave PIX |
| `pix_nome` | TEXT | Titular da chave PIX |
| `horario` | TEXT | Horário de funcionamento |
| `taxa_entrega_texto` | TEXT | Texto opcional da taxa |
| `valor_km` | REAL | Valor por quilômetro |
| `valor_minimo` | REAL | Taxa mínima |
| `raio_maximo` | REAL | Raio máximo de entrega |
| `permite_retirada` | INTEGER | `0` ou `1` |
| `modo_dados` | TEXT | `static`, `csv` ou `xlsxHosted` |
| `csv_url` | TEXT | Link da planilha principal |
| `csv_url_adicionais` | TEXT | Link da planilha de adicionais |
| `ativo` | INTEGER | Permite arquivar sem apagar |
| `criado_em` | TEXT | Data de criação |
| `atualizado_em` | TEXT | Data da última alteração |

### produtos

Armazena os itens vendidos no cardápio.

| Campo | Tipo | Observação |
|---|---|---|
| `id` | INTEGER | Chave primária |
| `cardapio_id` | INTEGER | Relacionamento com `cardapios` |
| `categoria` | TEXT | Categoria do produto |
| `subcategoria` | TEXT | Subcategoria opcional |
| `nome` | TEXT | Nome do produto |
| `descricao` | TEXT | Descrição do produto |
| `preco` | REAL | Preço de venda |
| `imagem` | TEXT | URL da imagem |
| `tem_adicionais` | INTEGER | `0` ou `1` |
| `ordem` | INTEGER | Ordem de exibição |
| `ativo` | INTEGER | Permite ocultar o produto |
| `criado_em` | TEXT | Data de criação |
| `atualizado_em` | TEXT | Data da última alteração |

### adicionais

Armazena os adicionais disponíveis para os produtos.

| Campo | Tipo | Observação |
|---|---|---|
| `id` | INTEGER | Chave primária |
| `cardapio_id` | INTEGER | Relacionamento com `cardapios` |
| `nome` | TEXT | Nome do adicional |
| `preco` | REAL | Preço adicional |
| `imagem` | TEXT | URL da imagem |
| `ordem` | INTEGER | Ordem de exibição |
| `ativo` | INTEGER | Permite ocultar o adicional |
| `criado_em` | TEXT | Data de criação |
| `atualizado_em` | TEXT | Data da última alteração |

### produto_adicionais

Relaciona produtos que podem utilizar determinados adicionais.

| Campo | Tipo | Observação |
|---|---|---|
| `produto_id` | INTEGER | Relacionamento com `produtos` |
| `adicional_id` | INTEGER | Relacionamento com `adicionais` |

Essa tabela só será necessária caso os adicionais sejam diferentes para cada produto. Se todos os adicionais puderem ser usados em todos os produtos, ela pode ser omitida inicialmente.

### versoes_cardapio

Opcional. Permite manter histórico antes de alterações importantes.

| Campo | Tipo | Observação |
|---|---|---|
| `id` | INTEGER | Chave primária |
| `cardapio_id` | INTEGER | Relacionamento com `cardapios` |
| `dados_json` | TEXT | Cópia dos dados daquela versão |
| `criado_em` | TEXT | Data da versão |
| `observacao` | TEXT | Descrição da alteração |

## Relacionamentos

```text
clientes 1 ─── N cardapios
cardapios 1 ─── N produtos
cardapios 1 ─── N adicionais
produtos N ─── N adicionais
cardapios 1 ─── N versoes_cardapio
```

Quando um cardápio for excluído, seus produtos e adicionais relacionados deverão ser excluídos ou arquivados conforme a regra escolhida. A recomendação inicial é usar exclusão em cascata apenas para dados que não precisam de histórico.

## APIs Planejadas

### Clientes

- `GET /api/clientes`
- `GET /api/clientes/:id`
- `POST /api/clientes`
- `PUT /api/clientes/:id`
- `DELETE /api/clientes/:id`

### Cardápios

- `GET /api/cardapios`
- `GET /api/cardapios/:id`
- `POST /api/cardapios`
- `PUT /api/cardapios/:id`
- `DELETE /api/cardapios/:id`
- `POST /api/cardapios/:id/duplicar`
- `POST /api/cardapios/:id/versoes`

### Produtos e adicionais

- `POST /api/cardapios/:id/importar-planilha`
- `GET /api/cardapios/:id/produtos`
- `PUT /api/produtos/:id`
- `DELETE /api/produtos/:id`
- `GET /api/cardapios/:id/adicionais`
- `PUT /api/adicionais/:id`
- `DELETE /api/adicionais/:id`

### Geração

- `GET /api/cardapios/:id/exportar`
- `POST /api/cardapios/:id/gerar-html`
- `POST /api/cardapios/:id/publicar-netlify`

## Fluxo Planejado

1. O usuário cadastra ou seleciona um cliente.
2. O usuário cria um cardápio para esse cliente.
3. Os dados da empresa são salvos na tabela `cardapios`.
4. A planilha é importada e convertida para `produtos` e `adicionais`.
5. O usuário visualiza e edita a prévia.
6. O sistema salva as alterações.
7. O sistema gera o HTML final.
8. Opcionalmente, o sistema cria uma versão histórica.

## Regras Importantes

- Valores monetários devem ser armazenados como `REAL` inicialmente; para maior precisão financeira, considerar armazenar centavos como `INTEGER`.
- URLs e textos recebidos do usuário devem ser tratados antes de entrar no HTML.
- O banco deve ter backup automático.
- O arquivo SQLite não deve ser exposto publicamente.
- O backend deve usar consultas parametrizadas.
- O sistema deve validar o `cliente_id` antes de salvar cardápios.
- A exclusão deve preferir arquivamento usando o campo `ativo`.
- Imagens grandes não devem ser armazenadas em base64 dentro do SQLite sem necessidade.

## Segurança

Se o sistema for publicado na internet:

- Adicionar autenticação de usuário.
- Usar sessões ou tokens seguros.
- Aplicar controle de acesso por cliente.
- Validar todos os dados recebidos pela API.
- Limitar tamanho de uploads.
- Proteger rotas administrativas.
- Configurar HTTPS.
- Não colocar senhas ou chaves de API no HTML.

## Backup

Plano mínimo:

- Backup diário de `database.sqlite`.
- Manter pelo menos sete cópias.
- Exportação manual em JSON ou CSV.
- Teste periódico de restauração.

## Evolução Recomendada

### Fase 1

- Backend Node.js.
- SQLite.
- Cadastro de clientes.
- Cadastro e edição de cardápios.
- Importação de planilhas.

### Fase 2

- Login.
- Histórico de versões.
- Duplicação de cardápios.
- Painel administrativo.
- Backup automático.

### Fase 3

- Publicação automática no Netlify.
- Domínio personalizado por cliente.
- Controle de pedidos.
- Migração para PostgreSQL se o volume crescer.

## Decisão Pendente

Antes da implementação, definir:

- Se o sistema será usado apenas localmente ou publicado online.
- Se haverá login para cada cliente.
- Se o banco também armazenará pedidos.
- Se o cardápio será publicado automaticamente no Netlify.
- Se as imagens serão armazenadas como URLs ou em um serviço de arquivos.

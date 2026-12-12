# Gerador de produtos

Gerador local de pacotes para o catálogo. Ele processa imagens no navegador, cria arquivos WebP padronizados e gera um `produtos.csv` com os caminhos relativos.

## Uso

1. Abra `index.html` em um navegador moderno.
2. Informe o nome do cliente.
3. Carregue o CSV com pelo menos a coluna `nome`.
4. Selecione as imagens já editadas. O nome do arquivo deve corresponder ao nome do produto.
5. Revise preço e categoria.
6. Clique em **Gerar pacote ZIP**.
6. Extraia o ZIP e envie a pasta `Produtos_nome-do-cliente` para o Google Drive.

## Convenção dos arquivos

O CSV é a lista principal dos produtos. Por exemplo, um produto `Dog Simples` encontra automaticamente `Dog Simples.jpg`, `dog-simples.png` ou `dog_simples.webp`. A coluna opcional `imagem` pode informar um nome de arquivo diferente.

O pacote gerado tem esta estrutura:

```text
Produtos_cliente/
  produtos.csv
  imagens/
    dog-simples.webp
```

O CSV usa ponto e vírgula como separador e contém os caminhos relativos das imagens. O processamento acontece no navegador; as imagens não são enviadas para um servidor.

## Publicação no Netlify

O diretório pode ser publicado diretamente no Netlify como um site estático. A biblioteca JSZip é carregada por CDN, portanto a primeira abertura precisa de conexão com a internet.

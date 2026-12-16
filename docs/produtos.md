# Produtos (aba **Produtos** da planilha)

O cardápio do site fica numa aba da mesma planilha do Pix e do painel. Para mudar preço, foto ou
categoria, ou para esconder um produto que acabou, edite a planilha: não precisa mexer no site.

| Nome | Preço (R$) | Categoria | Descrição | Imagem (link) | Disponível |
|---|---|---|---|---|---|
| Monster | 11,00 | Bebidas | | https://…/monster.jpg | sim |
| Paçoca | 1,00 | Doces | Unidade | https://…/pacoca.webp | não |

- **Nome**: como aparece no site. Cada nome precisa ser único; linhas repetidas são ignoradas.
- **Preço (R$)**: número (`2,50`). Linha sem preço não aparece no site.
- **Categoria**: agrupa os produtos e cria o menu de categorias. A ordem das linhas é a ordem no site.
- **Descrição**: opcional.
- **Imagem (link)**: endereço da foto (começa com `https://`). Também vale a fórmula `=IMAGE("https://…")`,
  que mostra a foto dentro da planilha. Sem link, o site mostra um desenho cinza.
- **Disponível**: `sim` ou vazio = aparece no site; `não` (ou `esgotado`) = some do site e não pode ser pedido.
  Também funciona com caixa de seleção (marcada = disponível).

As mudanças aparecem no site em até **1 minuto**. Quem já está com o site aberto vê a versão nova
ao recarregar a página.

## Como ativar (≈3 min)

1. No Apps Script, cole a versão nova do [`apps-script/Code.gs`](../apps-script/Code.gs) e salve.
2. Rode a função **`configurar`** uma vez. Ela cria a aba **Produtos** já preenchida com o cardápio que
   estava no antigo `produtos.json` (se a aba já tiver produtos, nada é apagado).
3. **Implantar › Gerenciar implantações › ✏️ › Versão: Nova versão › Implantar**. A URL continua a mesma,
   então o `index.html` e o `dashboard.html` não precisam mudar.
4. Publique o site novo. Se a propriedade `PRODUTOS_URL` existir no Apps Script, pode apagá-la: não é mais usada.

Se o site mostrar "Não foi possível carregar o cardápio", faltou o passo 3 (ou a `API_URL` do `index.html`
não é a do seu Apps Script).

## Detalhes

- **Preço seguro**: o valor do Pix é sempre calculado no Apps Script com os preços da aba; mudar o preço
  no navegador não muda o valor cobrado.
- **Renomear um produto**: o painel junta as vendas pelo nome, então vendas antigas continuam com o nome
  antigo. Quem tinha o produto no carrinho perde esse item e precisa adicioná-lo de novo.
- **Site rápido**: cada aparelho guarda a última lista recebida e abre o site com ela na hora,
  trocando pela versão da planilha assim que o Apps Script responde.

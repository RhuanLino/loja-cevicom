# loja-cevicom
## Produtos

O cardápio fica na aba **Produtos** da planilha do Google (nome, preço, categoria, foto e se está
disponível). Edite a planilha e o site muda em até 1 minuto. Como ativar: [`docs/produtos.md`](docs/produtos.md).

## Carrinho e pagamento por Pix

O site tem carrinho de compras e gera o **Pix Copia e Cola** (com QR Code) do pedido.
A confirmação automática do pagamento (grátis, com celular Android) está descrita em
[`docs/pagamento-automatico.md`](docs/pagamento-automatico.md); o código do servidor fica em
[`apps-script/Code.gs`](apps-script/Code.gs).

## Painel da loja

[`dashboard.html`](dashboard.html) mostra lucro, receitas, despesas, produtos mais vendidos e pedidos,
lidos da mesma planilha do Pix. Como ativar: [`docs/painel.md`](docs/painel.md).

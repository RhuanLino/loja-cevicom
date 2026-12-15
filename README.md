# loja-cevicom
## Carrinho e pagamento por Pix

O site tem carrinho de compras e gera o **Pix Copia e Cola** (com QR Code) do pedido.
A confirmação automática do pagamento (grátis, com celular Android) está descrita em
[`docs/pagamento-automatico.md`](docs/pagamento-automatico.md); o código do servidor fica em
[`apps-script/Code.gs`](apps-script/Code.gs).

## Painel da loja

[`dashboard.html`](dashboard.html) mostra lucro, receitas, despesas, produtos mais vendidos e pedidos,
lidos da mesma planilha do Pix. Como ativar: [`docs/painel.md`](docs/painel.md).

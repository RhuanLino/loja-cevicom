# loja-cevicom
## Produtos

O cardápio fica na aba **Produtos** da planilha do Google (nome, preço, categoria, foto e se está
disponível). Edite a planilha e o site muda em até 1 minuto. Como ativar: [`docs/produtos.md`](docs/produtos.md).

## Carrinho e pagamento por Pix

O site tem carrinho de compras e gera o **Pix Copia e Cola** (com QR Code) do pedido.
A confirmação automática do pagamento (grátis, com celular Android) está descrita em
[`docs/pagamento-automatico.md`](docs/pagamento-automatico.md); o código do servidor fica em
[`apps-script/Code.gs`](apps-script/Code.gs).

## iPad do balcão (modo balcão)

A loja também funciona no Safari antigo do **iPad 2 (iOS 9)**, para os clientes fazerem o pedido
direto no balcão. Abra o endereço da loja com `?balcao` no final (ex.: `.../index.html?balcao`) e, no
Safari, use **Compartilhar › Adicionar à Tela de Início** para abrir em tela cheia.

No modo balcão:
- o nome do pagador não fica salvo: cada cliente digita o seu;
- o QR Code do Pix aparece maior (o cliente paga lendo a tela com o celular) e não há "Copiar código" nem WhatsApp;
- depois do pagamento confirmado (20 s) ou de 2 minutos sem ninguém mexer, a loja volta sozinha ao início.

No Safari antigo a loja fala com o Apps Script por JSONP (`?callback=`), porque ele não segue o
redirecionamento do `/exec`. Por isso o iPad só carrega o cardápio com o `Code.gs` atualizado e
implantado (**Implantar › Gerenciar implantações › ✏️ › Versão: Nova versão › Implantar**).

**Ao editar o `index.html`, mantenha a compatibilidade com o iOS 9:** o JavaScript é ES5 (sem `=>`,
`let`/`const`, `async`/`await`, `fetch`, `Intl`…) e o CSS não usa `display: grid`, `gap` em flexbox,
`inset`, `min()`/`max()` nem `env()` direto. As regras estão comentadas no começo do `<style>` e do `<script>`.

## Painel da loja

[`dashboard.html`](dashboard.html) mostra lucro, receitas, despesas, produtos mais vendidos e pedidos,
lidos da mesma planilha do Pix. Como ativar: [`docs/painel.md`](docs/painel.md).

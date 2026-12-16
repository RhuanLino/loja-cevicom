# Painel da loja (`dashboard.html`)

Página separada para você acompanhar a loja: lucro, receitas, despesas, o que mais saiu,
horário das vendas e a lista de pedidos. Abra `SEU_SITE/dashboard.html` (ela não aparece
no cardápio e pede senha).

Os dados vêm da mesma planilha do Pix automático ([pagamento-automatico.md](pagamento-automatico.md)):

- **Receita** = soma dos pedidos com status `pago` na aba **Pedidos** (inclui os que você marcar `pago` à mão).
- **Despesas** = aba **Despesas**, criada sozinha. Você lança pelo próprio painel ou digita direto na planilha.
- **Lucro** = receita − despesas do período escolhido.

## Como ativar (≈3 min)

1. No Apps Script, cole a versão nova do [`apps-script/Code.gs`](../apps-script/Code.gs) e salve.
2. **Configurações do projeto › Propriedades do script › Adicionar propriedade**:
   | Propriedade | Valor |
   |---|---|
   | `SENHA_PAINEL` | a senha que você vai digitar no painel. Use uma diferente do `TOKEN` do celular |
3. Rode a função **`configurar`** uma vez (cria a aba **Despesas**).
4. **Implantar › Gerenciar implantações › ✏️ › Versão: Nova versão › Implantar**. A URL continua a mesma,
   então o `index.html` e o `dashboard.html` não precisam mudar.
5. Abra `dashboard.html`, digite a senha e marque "Lembrar neste aparelho" no seu celular.

Se o painel disser que o Apps Script "ainda está na versão antiga", faltou o passo 4.

## O que tem no painel

| Bloco | O que mostra |
|---|---|
| Filtros | Hoje, 7 dias, 30 dias, Este mês, Mês passado, Tudo |
| Lucro | receita − despesas, com a margem |
| Cartões | receita, despesas, pedidos pagos, ticket médio, itens vendidos e pedidos não pagos, comparados com o período anterior de mesmo tamanho |
| Receitas e despesas | colunas por dia (por semana ou mês em períodos longos); toque numa coluna para ver os valores; "Ver em tabela" mostra tudo em números |
| O que mais saiu | produtos mais vendidos em unidades ou em R$ |
| Horário das vendas | pedidos pagos por hora e o horário de pico |
| Despesas | formulário para lançar, total por categoria e as últimas despesas (com botão de excluir) |
| Pedidos | lista com busca por nome, pedido ou produto; filtros Pagos / Não pagos / Todos |

O painel se atualiza sozinho a cada minuto enquanto estiver aberto.

## Detalhes

- **Valor por produto (R$)**: a planilha guarda o total do pedido, não o preço de cada item. O painel divide
  o total pelo preço atual da aba **Produtos**. Se você mudar um preço, as vendas antigas daquele produto
  passam a ser divididas pelo preço novo (o total do pedido continua certo).
- **Despesas lançadas na planilha**: preencha **Data** (ex.: `15/12/2026`), **Descrição**, **Categoria** e
  **Valor (R$)**. A coluna **ID** pode ficar com qualquer texto único (ex.: `D1`); sem ID a despesa aparece,
  mas o botão de excluir não a encontra.
- **Segurança**: os dados só saem do Apps Script com a `SENHA_PAINEL`. Depois de 8 senhas erradas em
  15 minutos, o painel fica bloqueado por 15 minutos. Para trocar a senha, mude a propriedade; os aparelhos
  que guardaram a antiga voltam para a tela de senha.

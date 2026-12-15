# Confirmação automática de Pix (grátis, com Android)

Como funciona:

```
Cliente informa o NOME de quem vai pagar e confirma ──► Apps Script cria o pedido (valor exato)
Cliente paga o Pix ─────────► banco notifica o seu celular Android
MacroDroid (no celular) ────► envia o texto da notificação para o Apps Script
Apps Script ────────────────► acha o pedido com esse valor + esse nome e marca "pago"
Tela do cliente ────────────► consulta a cada 4 s e mostra "Pagamento confirmado ✓"
```

Tudo roda no Google (planilha + Apps Script) e no app MacroDroid, sem custo. Se qualquer parte falhar, o site volta a funcionar como antes (Pix Copia e Cola + comprovante no WhatsApp).

### Como o pedido é identificado (sem mexer no valor)

O código Pix leva o número do pedido no `txid`, mas **o banco não repassa o `txid` nem a mensagem** na notificação (a mensagem só aparece no comprovante). O que a notificação do Banco do Brasil traz é, por exemplo:

> Pix Recebido — *Que ótimo! Thiago S Ferreira, CPF/CNPJ \*\*\*.628.163-\*\* , enviou um Pix de R$ 7,00, da Instituição BCO SANTANDER (BRASI, para sua conta Corrente às 17:46.*

Por isso o site pede o **nome de quem vai pagar** e o script confere **valor + nome**. A comparação ignora acentos, maiúsculas e "de/da/do". O banco costuma **abreviar** o nome do pagador (ex.: "THIAGO S FERREIRA"), então a regra é:

- o **primeiro nome** digitado precisa aparecer inteiro na notificação;
- os **outros nomes** podem aparecer inteiros **ou só pela inicial**.

| Digitado no site | Notificação do banco | Confere? |
|---|---|---|
| Thiago Ferreira | THIAGO S FERREIRA | sim |
| Thiago Santos Ferreira | THIAGO S FERREIRA | sim ("Santos" = "S") |
| Thiago Ferreira | THIAGO S F SANTOS | sim ("Ferreira" = "F") |
| Tiago Ferreira | THIAGO S FERREIRA | não (primeiro nome diferente) |
| Maria Silva | MARIA C SOUZA | não |

Dois clientes com o mesmo valor ao mesmo tempo são separados pelo nome. Quando confirma, o script grava na coluna **Pago por (banco)** o nome como o banco mostrou.

Limitação: se **outra pessoa** pagar (ex.: a mãe paga o pedido do filho), o nome não bate e o pedido **não é confirmado sozinho**. A aba **Notificacoes** mostra, na coluna de resultado, os dois nomes lado a lado, ex.: `valor bate com PK7M2Q ("Thiago Ferreira"), mas o banco mostrou "JOAO P SILVA"`: confira e marque `pago` na planilha. Se preferir confirmar só pelo valor, mude `EXIGIR_NOME` para `false` no `Code.gs`; mas então qualquer Pix de mesmo valor, de qualquer pessoa, confirma o pedido mais antigo com aquele valor.

## 1. Planilha e script (≈10 min)

1. Crie uma planilha em <https://sheets.google.com> (ex.: "Pedidos Rhuan Lanches").
2. Menu **Extensões › Apps Script**. Apague o conteúdo e cole o arquivo [`apps-script/Code.gs`](../apps-script/Code.gs). Salve.
3. Engrenagem **Configurações do projeto › Propriedades do script › Adicionar propriedade**:
   | Propriedade | Valor |
   |---|---|
   | `TOKEN` | uma senha longa e aleatória (ex.: 30 letras e números). Só você e o seu celular devem conhecê-la |
   | `PRODUTOS_URL` | endereço público do `produtos.json` do seu site (recomendado: assim o preço é conferido no servidor e ninguém consegue pagar menos mexendo no navegador) |
4. No editor, escolha a função **`configurar`** e clique em **Executar**. Autorize o acesso quando o Google pedir (aparece "app não verificado": *Avançado › Acessar*; é o seu próprio script). Isso cria as abas **Pedidos** e **Notificacoes**.
5. **Implantar › Nova implantação › tipo "App da Web"**:
   - Executar como: **Eu**
   - Quem pode acessar: **Qualquer pessoa**
   
   Copie a **URL do app da Web** (termina em `/exec`).
6. No `index.html`, cole essa URL em `const API_URL = "...";` e publique o site.

> Se a aba **Pedidos** já existia, as colunas novas (**Pagador**, **Pago por (banco)**) são acrescentadas ao cabeçalho sozinhas no próximo pedido; não precisa apagar nada.

> Sempre que alterar o `Code.gs`, faça **Implantar › Gerenciar implantações › ✏️ › Versão: Nova versão › Implantar**. Sem isso a URL continua rodando o código antigo.

### Teste rápido do script (sem celular)

Abra no navegador, trocando `URL` e `TOKEN`:

```
URL?action=notificacao&token=TOKEN&texto=Fulano de Tal, CPF/CNPJ ***.628.163-** , enviou um Pix de R$ 34,00 para sua conta
```

Deve responder `{"ok":true,"resultado":"..."}`, e a linha aparece na aba **Notificacoes**. Para um teste completo, faça um pedido no site com o nome "Fulano de Tal" e depois rode a URL acima com o valor exato do pedido: a tela deve virar "Pagamento confirmado".

## 2. Celular Android com MacroDroid

1. Instale o **MacroDroid** (Play Store, versão grátis; permite até 5 macros).
2. Conceda ao MacroDroid o **acesso às notificações** (ele pede ao criar o gatilho).
3. Nas configurações do Android, tire o MacroDroid da **otimização de bateria** ("Sem restrições"), senão o sistema pode matá-lo e as notificações deixam de ser lidas.
4. Crie uma macro:
   - **Gatilho › Notificação › Notificação recebida**: escolha o **app do seu banco**. Se o app mandar outras notificações (promoções), filtre pelo texto, por exemplo *contém* `enviou um Pix` (no Banco do Brasil o corpo da notificação é "…enviou um Pix de R$ …"; o "Pix Recebido" é só o título). Se o seu texto for diferente, ajuste o filtro e confira a aba **Notificacoes**.
   - **Ação › Conectividade › Requisição HTTP**:
     - Método: **POST**
     - URL: `URL_DO_APPS_SCRIPT?action=notificacao&token=SEU_TOKEN`
     - Tipo de conteúdo: **text/plain**
     - Corpo: o **texto da notificação** (toque no botão `{…}` de texto mágico e escolha o texto/título da notificação; o nome exato varia conforme a versão do app).
5. Faça um Pix de teste de valor baixo para você mesmo (de outra conta) e confira a aba **Notificacoes**: o texto da notificação deve aparecer. Se o texto chegar sem "R$ 0,00" no formato brasileiro, o valor não será reconhecido.

## Como ler a planilha

- **Pedidos**: um pedido por linha, com itens, valor a pagar e status (`pendente`, `pago`, `expirado`). Para separar o que entregar, olhe as linhas `pago`.
- **Notificacoes**: tudo o que o celular enviou e o que o script fez com cada uma ("pedido P4K2M marcado como pago", "sem pedido pendente com R$ 34.07", "ignorada: ..."). É aqui que você vê o motivo quando um pagamento não foi reconhecido.

## Regras e limites

- O valor é o **total exato** do pedido; quem diferencia pedidos de mesmo valor é o nome do pagador.
- O pedido aguarda **30 min**; depois disso a tela mostra "expirado". Por mais **10 min** o valor continua reservado e ainda é aceito, para quem pagou na última hora. Esses tempos ficam no topo do `Code.gs`.
- Até **40 pedidos** aguardando ao mesmo tempo; passando disso o site pede para tentar em alguns minutos.
- Notificações como "Você enviou/pagou..." são ignoradas. Valem textos com "recebeu", "recebido", "te enviou", "te transferiu" e "...enviou um Pix... para sua conta".
- O banco precisa mostrar o **nome do pagador** na notificação (o BB mostra). Se o seu mostrar só o valor, use `EXIGIR_NOME = false` ou confirme manualmente.
- O celular precisa estar **ligado, com internet e com o MacroDroid ativo**. Se estiver desligado, o pedido fica `pendente`: confira o extrato e marque `pago` à mão na planilha (o cliente também pode mandar o comprovante pelo WhatsApp).
- Cota gratuita do Google: cada consulta da tela do cliente é uma execução do script. Dezenas de pedidos por dia cabem folgado.
- Para quem tem **dúvida de fraude**: confira na planilha se o valor pago bate com os itens antes de entregar. Com `PRODUTOS_URL` configurada o valor é calculado no servidor, não pelo navegador.

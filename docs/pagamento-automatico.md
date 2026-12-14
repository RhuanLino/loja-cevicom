# Confirmação automática de Pix (grátis, com Android)

Como funciona:

```
Cliente confirma o pedido ──► Apps Script cria o pedido com valor único (ex.: R$ 34,07)
Cliente paga o Pix ─────────► banco notifica o seu celular Android
MacroDroid (no celular) ────► envia o texto da notificação para o Apps Script
Apps Script ────────────────► acha o pedido com esse valor e marca "pago"
Tela do cliente ────────────► consulta a cada 4 s e mostra "Pagamento confirmado ✓"
```

Tudo roda no Google (planilha + Apps Script) e no app MacroDroid, sem custo. Se qualquer parte falhar, o site volta a funcionar como antes (Pix Copia e Cola + comprovante no WhatsApp).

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

> Sempre que alterar o `Code.gs`, faça **Implantar › Gerenciar implantações › ✏️ › Versão: Nova versão › Implantar**. Sem isso a URL continua rodando o código antigo.

### Teste rápido do script (sem celular)

Abra no navegador, trocando `URL` e `TOKEN`:

```
URL?action=notificacao&token=TOKEN&texto=Você recebeu um Pix de R$ 34,07
```

Deve responder `{"ok":true,"resultado":"..."}`, e a linha aparece na aba **Notificacoes**. Para um teste completo, faça um pedido no site e depois rode a URL acima com o valor exato mostrado na tela: a tela do pedido deve virar "Pagamento confirmado".

## 2. Celular Android com MacroDroid

1. Instale o **MacroDroid** (Play Store, versão grátis; permite até 5 macros).
2. Conceda ao MacroDroid o **acesso às notificações** (ele pede ao criar o gatilho).
3. Nas configurações do Android, tire o MacroDroid da **otimização de bateria** ("Sem restrições"), senão o sistema pode matá-lo e as notificações deixam de ser lidas.
4. Crie uma macro:
   - **Gatilho › Notificação › Notificação recebida**: escolha o **app do seu banco**. Se o app mandar outras notificações (promoções), filtre pelo texto, por exemplo *contém* `recebeu` (use a palavra que o seu banco usa: "recebeu", "Pix recebido"...).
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

- Cada pedido soma de **0 a 9 centavos** para ter valor único entre os pedidos pendentes. O cliente vê o valor exato na tela.
- O pedido aguarda **30 min**; depois disso a tela mostra "expirado". Por mais **10 min** o valor continua reservado e ainda é aceito, para quem pagou na última hora. Esses tempos ficam no topo do `Code.gs`.
- Até **40 pedidos** aguardando ao mesmo tempo; passando disso o site pede para tentar em alguns minutos.
- Notificações como "Você enviou/pagou..." são ignoradas. Valem textos com "recebeu", "recebido", "te enviou", "te transferiu".
- O script só confirma que **entrou um Pix com aquele valor**, não **quem** pagou. Se duas pessoas pagarem o mesmo valor ao mesmo tempo, o valor único evita a confusão.
- O celular precisa estar **ligado, com internet e com o MacroDroid ativo**. Se estiver desligado, o pedido fica `pendente`: confira o extrato e marque `pago` à mão na planilha (o cliente também pode mandar o comprovante pelo WhatsApp).
- Cota gratuita do Google: cada consulta da tela do cliente é uma execução do script. Dezenas de pedidos por dia cabem folgado.
- Para quem tem **dúvida de fraude**: confira na planilha se o valor pago bate com os itens antes de entregar. Com `PRODUTOS_URL` configurada o valor é calculado no servidor, não pelo navegador.

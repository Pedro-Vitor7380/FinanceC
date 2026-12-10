# FinanceC: requisitos do app de controle financeiro

Documento que reúne todas as decisões tomadas até agora. Nenhum código foi escrito ainda.

## 1. Visão geral

- App de controle financeiro pessoal, de uso individual por enquanto.
- Formato: **PWA** (site instalável na tela inicial do celular, que também abre no PC). Sem loja de apps.
- Idioma: português. Moeda: real (R$).
- Expansível: pode virar um app com login e dados na nuvem no futuro.

## 2. Armazenamento

- **Agora:** dados guardados apenas no aparelho (navegador).
- **Futuro:** login e sincronização na nuvem. A estrutura de dados deve permitir essa migração sem reescrever tudo.

## 3. Navegação

- Menu na **barra inferior** do celular, com 4 abas:
  1. Novo gasto
  2. Empréstimos (dinheiro emprestado)
  3. Resumo (totais do mês)
  4. Gastos (lista, editar, apagar)

## 4. Novo gasto (questionário)

Campos, nesta ordem:

| Campo | Tipo | Regras |
|---|---|---|
| Valor | texto numérico | Obrigatório. Aceita vírgula ou ponto. |
| Dia | seletor de data | Padrão: hoje. Pode ser trocado para um gasto antigo. |
| Lugar | lista + "Criar novo lugar" | Predefinidos: Mercado, Restaurante, Posto, Farmácia. |
| Nome do estabelecimento | texto | Aparece só se o lugar for **Mercado** ou **Restaurante**. |
| Coisa | lista + "Criar nova coisa" | Predefinidos: Almoço/Jantar, Transporte, Lazer, Compras. |
| Alguém vai pagar? | sim / não | Se **sim**, aparece o campo "Quem deve pagar" (texto livre). |
| Forma de pagamento | escolha única | Crédito, Débito, Pix ou Dinheiro. |
| Número de parcelas | número | Aparece só para **Crédito**. Padrão: 1. |

Regras adicionais:

- Lugares e coisas criados pelo usuário ficam salvos e passam a aparecer na lista.
- **Sugestão de lugar:** se um mesmo lugar não cadastrado aparecer **mais de 10 vezes no mês**, o formulário mostra um aviso sugerindo cadastrá-lo, com um botão para isso.
- **Parcelas:** o valor digitado é o **total da compra**, dividido pelo número de parcelas. Cada parcela cai no mês seguinte ao anterior, automaticamente, até acabar. *(Premissa: confirmar.)*
- Ao salvar, o formulário é limpo e aparece uma confirmação curta.

## 5. Alguém vai pagar (a receber)

- Gastos marcados como "alguém vai pagar" **entram no total gasto do mês**.
- Aparece também um total **"a receber"** separado, somando os gastos desse tipo ainda não pagos.
- Botão **"já pagou"**: o valor sai da lista e do total "a receber". Ele **continua no total gasto do mês**. *(Premissa: confirmar.)*

## 6. Dinheiro emprestado (aba própria)

- Campos: valor, dia, forma de pagamento, número de parcelas (crédito), **com quem**.
- **Não** tem lugar, coisa nem "alguém vai pagar".
- Botão **"marcar como devolvido"**.
- **Não entra** no resumo nem nos totais de gastos.
- Permite apagar o registro. *(Premissa: edição não foi pedida para empréstimos; confirmar.)*

## 7. Gastos (lista)

- Lista dos gastos do mês escolhido, com filtro por mês.
- Ações por item: **editar**, **apagar** e **"já pagou"** (quando aplicável).
- Edição: o registro abre no formulário de Novo gasto, já preenchido.

## 8. Resumo do mês

- Seletor de mês (padrão: mês atual).
- Cartões: **total gasto** e **total a receber**.
- Tabela: total por **lugar**, com a quantidade de gastos em cada um, ordenada do maior para o menor.
- Total geral do mês.

## 9. WhatsApp (experimental, etapa futura)

Não entra na primeira versão. Opções para decidir depois:

- **API oficial da Meta (WhatsApp Cloud API):** exige conta Meta Business, app no Meta for Developers, número dedicado (não recomendado usar número pessoal), servidor com URL pública HTTPS para o webhook e inscrição no campo `messages`.
- **Biblioteca não oficial (Baileys, whatsapp-web.js):** usa o número pessoal sem custo, mas viola os termos do WhatsApp. Risco de bloqueio da conta, inclusive permanente. Há também risco de segurança (fork falso do Baileys no npm roubava tokens). Se usada, só com chip secundário.
- **n8n:** ferramenta de automação. Tem nó "WhatsApp Trigger" e nó "WhatsApp Business Cloud", ambos da API oficial. Não dispensa a conta Meta. Pode rodar self-hosted gratuitamente.
- Documentação oficial: https://developers.facebook.com/documentation/business-messaging/whatsapp/get-started
- Documentação n8n: https://docs.n8n.io/integrations/builtin/trigger-nodes/n8n-nodes-base.whatsappTrigger/

### Custo estimado na API oficial (≈10 conversas de "novo gasto" por mês)

- Mensagens de texto livre dentro da **janela de atendimento de 24h**, iniciada por você, costumam ser gratuitas.
- Se alguma mensagem precisar de **template** (fora da janela de 24h), ela é cobrada. Estimativa de terceiros: cerca de R$ 0,035 por mensagem utility no Brasil, com valores que podem mudar.
- Estimativa para 10 conversas por mês: **de R$ 0 a poucos centavos por mês**, na prática.
- **Ressalvas:**
  - Meta anunciou que mensagens de serviço passarão a ter tarifa própria, com valores a serem publicados até 1º de setembro de 2026. Pode mudar o cálculo.
  - Os valores em R$ vieram de fontes de terceiros. Confirmar na tabela oficial de preços antes de contratar.
  - Pode haver taxa mensal do número ou exigência de método de pagamento. Não confirmado.
- Tabela oficial de preços: https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing

## 10. Premissas a confirmar

1. Parcelas: o valor digitado é o total da compra, dividido pelo número de parcelas.
2. "Já pagou": o valor sai da lista de "a receber", mas continua no total gasto do mês.
3. Empréstimos: têm parcelas e "marcar como devolvido", mas não têm edição.
4. Edição e exclusão de gastos: permitidas.
5. Lugares e coisas criados pelo usuário ficam disponíveis para próximos registros.

## 11. Pendências

- Confirmar as premissas acima.
- Decidir a integração com WhatsApp (somente após o app funcionar).
- Definir se haverá login e nuvem no futuro, e quando.

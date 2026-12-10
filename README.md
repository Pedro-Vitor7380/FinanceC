# FinanceC

Controle financeiro pessoal em formato PWA. Os dados ficam no navegador do aparelho.

Requisitos e decisões: veja [REQUISITOS.md](REQUISITOS.md).

## Como rodar

O service worker exige HTTP ou HTTPS, então não funciona abrindo o `index.html` direto do disco. Use um servidor local:

```bash
cd C:/git/FinanceC
python -m http.server 8080
```

Depois abra `http://localhost:8080` no navegador. No celular, para testar na mesma rede, use o IP do PC no lugar de `localhost` e instale pelo menu do navegador ("Adicionar à tela inicial").

## Estrutura

- `index.html`: estrutura e barra inferior
- `styles.css`: visual
- `app.js`: toda a lógica (gastos, empréstimos, resumo, sugestões)
- `manifest.webmanifest` e `sw.js`: instalação e uso offline
- `icon.svg`: ícone do app

## Observações

- Os dados ficam no `localStorage` do navegador. Limpar os dados do site apaga tudo, então faça backup quando houver essa função.
- Parcelas: o valor digitado é o total da compra, dividido pelo número de parcelas.
- Ainda não há login, nuvem nem integração com WhatsApp.

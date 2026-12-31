# MiniBlog

Um blog de vários autores em que o comentário fica preso a um parágrafo e aparece ao lado dele, como um bilhete colado na página. O site é um caderno aberto em cima de uma mesa: o índice ocupa as duas folhas, abrir um texto vira a página, e tudo cai na altura da pauta, 30px.

Qualquer pessoa lê. Quem tem conta comenta, escreve em Markdown com prévia, guarda rascunhos e publica. O autor também pode apagar comentários nos próprios textos.

`api/` é NestJS 12 com Drizzle e PostgreSQL. `web/` é Angular 22.

## O comentário que não se perde

O difícil aqui é o que acontece com um comentário quando o autor edita o texto.

Prender o comentário à posição do parágrafo quebra na primeira linha inserida no começo. Prender a um hash do conteúdo quebra quando alguém corrige uma vírgula. Escrever um código dentro do Markdown funciona, mas suja o texto e depende de o autor não apagar o código.

Então cada parágrafo é uma linha na tabela `blocks`, com um id que o autor nunca vê. A cada salvamento, a API compara os parágrafos novos com os antigos:

1. Texto idêntico mantém o id, mesmo que tenha mudado de lugar.
2. Do que sobrou, os pares com pelo menos metade das palavras em comum também mantêm, do mais parecido para o menos.
3. O resto é parágrafo novo.

O comentário aponta para esse id e guarda uma cópia do trecho comentado. Se o parágrafo some, o banco limpa a referência (`ON DELETE SET NULL`) e o comentário vai para o fim da página, com o trecho original, em "Comentários de uma versão anterior". O seed já cria um caso assim, no texto "O botão que cobrava duas vezes".

A comparação está em `api/src/posts/anchors.ts`.

## A página que vira

A folha é CSS 3D, sem biblioteca: oito tiras encaixadas uma na outra, cada uma girando um pouco mais que a anterior, o que dá a curva do papel. A frente leva uma cópia da página que estava aberta, e a página nova já está embaixo, pronta para ler. Com `prefers-reduced-motion`, a troca é direta. O código está em `web/src/app/core/page-turn.ts`.

Madeira, papel, folhagem e caneta são SVG desenhados por código, em `web/src/textures`. Não há foto no site.

## Rodar

Precisa de Node 22.22.3 ou mais novo. O banco de desenvolvimento é um Postgres embutido (PGlite), então não há o que instalar.

Copie `api/.env.example` para `api/.env` e preencha `SEED_PASSWORD` com 10 caracteres ou mais. Depois, num terminal:

```sh
cd api
npm install
npm run seed
npm run dev
```

E em outro:

```sh
cd web
npm install
npm start
```

O site abre em http://localhost:4202 e a API em http://localhost:3102. O seed cria `marina@miniblog.test` e `caio@miniblog.test`, os dois com a senha que você escolheu. São autores fictícios. Rode o seed com a API parada, porque o PGlite aceita um processo por vez.

Testes: `npm test` em cada pasta.

## Variáveis da API

| Nome | Para que serve |
| --- | --- |
| `DATABASE_URL` | Postgres de produção. Vazia, a API usa o PGlite em `api/.data` |
| `WEB_ORIGIN` | Endereço do site, o único aceito nas escritas. Padrão: `http://localhost:4202` |
| `NODE_ENV` | Com `production`, o cookie só trafega por HTTPS, e `DATABASE_URL` e `WEB_ORIGIN` passam a ser obrigatórias |
| `TRUSTED_PROXIES` | Quantos proxies ficam na frente da API. Sem isso, o limite de login enxerga o IP do proxy |
| `PORT` | Porta da API. Padrão: 3102 |
| `SEED_PASSWORD` | Senha das contas do seed |

Em produção, site e API precisam atender no mesmo domínio, com `/api` encaminhado para a API. As outras rotas devolvem o `index.html` do build de `web/`. As migrations rodam quando a API sobe.

Na Vercel, `vercel.json` publica o site como arquivo estático e a API como função (`api/index.js`). O build roda o seed, que só cria os textos de exemplo se o banco estiver vazio.

## Limites conhecidos

- Um parágrafo muito reescrito perde a âncora, e desfazer a edição depois não traz o comentário de volta para o lugar.
- Não há edição simultânea: se o mesmo texto estiver aberto em duas abas, vale o último salvamento.
- Um parágrafo com mais de 400 asteriscos, sublinhados ou tis fora de código sai sem negrito, itálico nem riscado. Sem esse teto, um texto montado de má-fé prendia a API por mais de 20 segundos.
- Imagens entram por endereço `https`. Não há upload, e todas ocupam nove linhas da pauta, seja qual for a proporção.
- A cor da caneta de cada pessoa sai do nome de usuário. São seis canetas, então duas pessoas podem escrever com a mesma.
- As migrations na subida supõem uma instância da API por vez.
- O site é renderizado no navegador, então buscadores que não executam JavaScript não veem os textos.
- Não há confirmação de e-mail nem recuperação de senha.

# Decisões

Cada decisão tem o porquê, as opções descartadas e a **reversão**: o fato concreto que tornaria a decisão errada.

## 2026-10-21 — Framework HTTP: Hono

| Opção | Custo | Ganho |
| --- | --- | --- |
| **Hono 4 + `@hono/node-server`** | Sem logger embutido (escrevemos um de ~100 linhas). Ecossistema de plugins menor. | 2 pacotes, zero dependências transitivas, ~2,5 MB. `app.request()` testa a app sem abrir porta. Middlewares prontos para request id, limite de corpo e headers de segurança. Roda igual em Node, Bun, Deno e Workers. |
| Fastify 5 | 48 pacotes, ~13 MB (medido com `npm install fastify@5`). | Logger pino embutido, validação por schema JSON, `inject()` para teste, ecossistema grande. |
| Express 5 | Sem tipos nativos, sem validação, erro assíncrono só tratado a partir da v5. | O mais conhecido em vagas. |
| NestJS | Dezenas de pacotes, decorators, DI. | Estrutura pronta para times grandes. Exagero para um template mínimo. |

**Decisão:** Hono. É o que entrega os padrões pedidos (envelope, request id, 422 por campo, log com redação) com menos pacotes, e o teste roda na mesma montagem da app sem servidor.

**Reversão:** trocar para Fastify se (a) o projeto precisar de plugins que só existem no ecossistema Fastify (ex.: `@fastify/multipart`, rate limit com Redis), ou (b) um benchmark do próprio projeto mostrar o logger caseiro como gargalo (mais de 5% do tempo de resposta), ou (c) uma vaga-alvo pedir Fastify ou Nest explicitamente.

## 2026-10-21 — Rodar TypeScript direto no Node 24, sem build

**Decisão:** o Node 24 remove os tipos sozinho (type stripping). `node src/main.ts` roda o código; `tsc` só faz typecheck (`noEmit`). O `tsconfig` liga `erasableSyntaxOnly` e `allowImportingTsExtensions`, então o compilador recusa sintaxe que o Node não sabe remover (enum, namespace, parameter property).

**Descartado:** `tsx` (uma dependência a mais), `tsc` com `outDir` (passo de build e pasta `dist` que pode ficar velha).

**Reversão:** voltar a ter build se o deploy exigir JavaScript puro (ex.: runtime sem type stripping), se uma lib exigir decorators/`emitDecoratorMetadata`, ou se o tempo de boot medido ficar acima de 1 s.

## 2026-10-21 — Testes com `node:test`, lint e formatação com Biome

**Decisão:** o runner nativo do Node (`node --test`) e o `node:assert`. Lint e formatação num binário só, o Biome, com `noProcessEnv` ligado (só `config/env.ts` pode ler `process.env`).

**Descartado:** Vitest/Jest (dependência e config a mais; o runner nativo já tem `describe`, `it`, glob e watch). ESLint + Prettier + typescript-eslint (vários pacotes e configs).

**Reversão:** adotar Vitest se o projeto precisar de mocks de módulo, snapshot ou cobertura com piso em um comando só. Adotar ESLint se precisar de uma regra que o Biome não tem.

## 2026-10-21 — Envelope por função `ok()`, não por middleware

**Decisão:** o handler chama `ok(c, valor)` e recebe `{ data, meta }`. Erros passam pelo `onError`, que monta `{ error, meta }`.

**Por quê:** no Hono o handler devolve um `Response`. Um middleware que reabre o corpo para embrulhar custaria parse duplo do JSON e quebraria respostas que não são JSON. A função mantém um formato só e é óbvia de ler.

**Descartado:** middleware que reescreve a resposta; deixar cada handler montar o próprio formato.

**Reversão:** se aparecer um handler devolvendo `c.json()` direto em produção, criar um teste de arquitetura que proíba `c.json(` fora de `shared/envelope.ts`.

## 2026-10-21 — Request id e log

**Decisão:** usar o middleware `requestId()` do Hono (aceita `x-request-id` da borda, valida formato e tamanho, senão gera UUID) e guardar o id num `AsyncLocalStorage`. O logger lê o id dali, então toda linha de log da requisição sai com ele.

**Descartado:** pino (bom, mas é dependência a mais para um template; o nome `logger` deixa trocar sem mexer no resto); passar o id por parâmetro (polui todas as assinaturas).

**Reversão:** adotar pino se o volume de log exigir transporte assíncrono ou se a plataforma de log pedir formato específico.

## 2026-10-21 — Paginação por cursor opaco

**Decisão:** `limit` de 1 a 100 (default 20), `orderBy` só de uma allowlist, `cursor` opaco em base64url. Hoje o cursor guarda `orderBy:offset`; o cliente não sabe disso. Cursor gerado para outro `orderBy`, ou adulterado, responde 422.

**Por quê:** nenhuma lista sem teto e ninguém ordena por coluna sem índice. Cursor opaco deixa trocar offset por keyset (última chave) sem quebrar cliente.

**Reversão:** com banco e tabelas grandes, offset fica lento (o banco lê e descarta as linhas puladas). Quando uma lista passar de ~10 mil linhas, trocar o conteúdo do cursor para a última chave ordenada.

## 2026-10-21 — Erro no log: allowlist de campos, `message` e `stack` sem filtro

**Decisão:** de um `Error` o log guarda só `name`, `message`, `stack`, `code`, `status`, `statusCode` e a `cause` (se for `Error`, pelo mesmo filtro; se for objeto, vira `[non-error cause]`). Propriedades como `config`, `request` e `response` de clientes HTTP ficam de fora.

**Risco aceito:** `message` e `stack` entram como vieram. Uma lib pode pôr dado na mensagem (URL com `?token=`, `detail` do Postgres com valor de coluna).

**Descartado:** filtrar texto da mensagem por regex (`Bearer \S+`, `token=...`): pega só os formatos previstos, dá falsa segurança e custa manutenção.

**Reversão:** filtrar `message` por regex, ou trocar a mensagem por um código, se um log real mostrar dado pessoal ou credencial vindo de `message` ou `stack`.

## 2026-10-22 — Códigos de campo do 422 em kebab-case

**Decisão:** o `code` de cada item de `fields` segue o kebab-case do catálogo de erros. O código do Zod é convertido (`too_small` vira `too-small`), e falha de formato leva o formato como sufixo (`invalid-format-email`). O `invalid_cursor` da paginação virou `invalid-cursor`.

**Por quê:** um vocabulário só no contrato. O front traduz e marca o campo pelo código, sem misturar dois estilos nem ler a mensagem em inglês.

**Descartado:** códigos próprios mapeados um a um a partir do Zod (uma tabela a manter a cada versão do Zod) e manter o snake_case do Zod (dois estilos na mesma resposta).

**Reversão:** se uma versão do Zod mudar os nomes dos códigos, o contrato muda junto. Quando houver um cliente em produção, trocar a conversão por uma tabela fixa, com teste que quebre ao surgir um código novo.

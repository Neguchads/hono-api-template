# backend-template

Template mínimo de API em **Node 24 + TypeScript + Hono**, para começar um backend novo já com os padrões que uma API de produção precisa: um formato só de resposta, erros com código estável, validação com erro por campo, log em JSON sem vazar senha, request id e health check.

## Problema que resolve

Todo projeto de API acaba reinventando as mesmas coisas, e cada um de um jeito: formato de erro diferente por rota, `console.log` com token no meio, `process.env` lido em todo lugar, lista sem limite. Este template resolve isso uma vez, com teste para cada padrão, e com o menor número de dependências possível.

## Tecnologias e por quê

| Ferramenta | Por quê |
| --- | --- |
| Node 24 | Roda `.ts` direto (type stripping), sem passo de build. Tem test runner nativo e `--env-file`. |
| Hono 4 | Framework HTTP sem dependências transitivas (3 pacotes em produção, contra 48 do Fastify). Testa a app com `app.request()`, sem abrir porta. |
| Zod 4 | Valida env, body e query com o mesmo schema que gera o tipo. |
| Biome | Lint e formatação num binário só. |
| `node:test` | Runner nativo: nenhuma dependência de teste. |

Detalhes, opções descartadas e quando rever cada escolha: [docs/DECISIONS.md](docs/DECISIONS.md).

## Como rodar

Requisitos: Node 24 ou mais novo.

```powershell
npm install
Copy-Item .env.example .env   # opcional: tudo tem default
npm run dev                   # http://localhost:3000, recarrega ao salvar
```

```powershell
npm run verify   # lint + typecheck + testes (o gate de merge)
npm start        # sem watch
```

## Demonstração

```powershell
curl.exe -s localhost:3000/health/live
curl.exe -s -X POST localhost:3000/api/v1/items -H "content-type: application/json" -d '{"name":"Livro"}'
curl.exe -s "localhost:3000/api/v1/items?limit=500"
```

Sucesso:

```json
{ "data": { "id": "8e9e…", "name": "Livro", "createdAt": "2026-10-22T01:09:53.551Z" },
  "meta": { "requestId": "smoke-1", "timestamp": "2026-10-22T01:09:53.551Z" } }
```

Validação (422):

```json
{ "error": { "code": "unprocessable", "message": "Some fields are invalid.",
    "fields": [{ "path": "limit", "code": "too-big", "message": "Too big: expected number to be <=100" }] },
  "meta": { "requestId": "c3ef…", "timestamp": "…" } }
```

Log (uma linha JSON por resposta, 4xx como `warn`, 5xx como `error` com stack, health só aparece quando falha):

```json
{"time":"…","level":"warn","message":"request rejected","requestId":"c3ef…","method":"GET","route":"/api/v1/items","status":422,"durationMs":2}
```

## Estrutura

```text
src/
  config/env.ts          único arquivo que lê process.env; valida com Zod no import
  shared/                envelope, catálogo de erros, validação, paginação, logger, middlewares HTTP
  modules/<área>/        rotas de cada área (health, items); um módulo não importa outro
  app.ts                 createApp(): a mesma montagem usada pelo main.ts e pelos testes
  main.ts                sobe o servidor
  architecture.test.ts   garante a direção dos imports: config <- shared <- modules <- raiz
```

Testes ficam ao lado do arquivo (`*.test.ts`).

## Padrões incluídos

| Padrão | Onde | Teste |
| --- | --- | --- |
| Env validado no boot, falha nomeando a variável | `src/config/env.ts` | `env.test.ts` |
| `{ data, meta }` / `{ error: { code, message, fields? }, meta }` | `src/shared/envelope.ts` | `app.test.ts` › envelope |
| Catálogo de erros em kebab-case | `src/shared/errors.ts` | `errors.test.ts` |
| 500 genérico (mensagem e stack só no log) | `src/shared/http.ts` | `app.test.ts` › errors |
| 422 com `fields: [{ path, code, message }]` | `src/shared/validation.ts` | `validation.test.ts`, `app.test.ts` |
| Log JSON com redação de segredos em qualquer profundidade | `src/shared/logger.ts` | `logger.test.ts` |
| Request id da borda ou gerado, igual em header, `meta` e log | `src/shared/http.ts`, `request-context.ts` | `app.test.ts` › request id |
| `/health/live` e `/health/ready` fora de `/api/v1` | `src/modules/health` | `app.test.ts` › health |
| Paginação com `limit` máximo 100 e `orderBy` de allowlist | `src/shared/pagination.ts` | `pagination.test.ts`, `app.test.ts` |
| DTO de escrita sem campo de privilégio | `src/modules/items` | `app.test.ts` › mass assignment |
| Headers de `HTTPException` 4xx preservados (ex.: `WWW-Authenticate`) | `src/shared/http.ts` | `http.test.ts` |
| Teto de itens no exemplo em memória (409 quando cheio) | `src/modules/items` | `items.routes.test.ts` |
| Fronteira entre camadas por regex sobre os imports | `src/architecture.test.ts` | ele mesmo |

## Como usar como base

1. Crie um módulo em `src/modules/<área>/` seguindo `items`.
2. Valide toda entrada com `parseOrFail(schema, input)`; responda com `ok(c, valor)`; falhe com `throw fails('código')`.
3. Nova variável de ambiente: adicione no schema de `src/config/env.ts` e no `.env.example`.
4. Rode `npm run verify` antes de abrir PR.

Todo o código aqui foi escrito do zero.

## Autoria e licenciamento

Backend Template é um projeto original desenvolvido por Gustavo (Neguchads).

Copyright (c) 2026 Gustavo (Neguchads), referente às contribuições originais de sua titularidade. As dependências externas, incluindo Hono, Zod, Biome, TypeScript e Node.js, permanecem sob seus respectivos termos e avisos de autoria.

A licença de redistribuição do código original ainda deve ser definida pelo titular. Este aviso de autoria não concede uma licença pública adicional nem altera os direitos de terceiros.

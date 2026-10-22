# Roadmap

Cada item tem um critério de aceite que dá para conferir com um comando.

## Feito

| Item | Critério de aceite |
| --- | --- |
| Env validado no boot | `$env:PORT='abc'; node src/main.ts` sai com `Invalid environment: PORT: ...` |
| Envelope `{ data, meta }` / `{ error, meta }` | `POST /api/v1/items` com `{"name":"x"}` responde 201 com chaves `data` e `meta` |
| Catálogo de erros | `GET /api/v1/nada` responde 404 com `error.code = "not-found"` |
| 500 genérico | Erro não tratado responde 500 com `error.code = "internal"` sem a mensagem original (teste `hides the message of an unhandled error`) |
| 422 por campo | `GET /api/v1/items?limit=101&orderBy=id` responde 422 com `fields[].path` = `limit` e `orderBy` |
| Log JSON com redação | Campo `password`, `api_key` ou `Set-Cookie` sai como `[REDACTED]` (teste `redact`) |
| Request id | `curl -H "x-request-id: abc" /api/v1/items` devolve `x-request-id: abc` no header e `meta.requestId = "abc"` |
| Health | `GET /health/live` responde 200; `GET /api/v1/health/live` responde 404 |
| Paginação limitada | `limit` acima de 100 responde 422; `meta.pagination.nextCursor` é `null` na última página; cursor de outro `orderBy` responde 422 |
| Teste de arquitetura | Um import de `shared/` para `app.ts` faz `node --test src/architecture.test.ts` falhar |
| Headers de erro 4xx | `HTTPException(401)` com `WWW-Authenticate` responde 401 em envelope e mantém o header (teste `keeps the headers`) |
| Teto do exemplo em memória | Com `maxItems` cheio, `POST /api/v1/items` responde 409 `conflict` (teste `refuses a new item`) |
| Um comando de gate | `npm run verify` roda lint, typecheck e testes e sai com código 0 |

## Planejado

| Item | Critério de aceite |
| --- | --- |
| CORS por env | `CORS_ORIGINS` vazio: `OPTIONS` de outra origem não recebe `access-control-allow-origin` |
| Banco (Postgres) em `infra/` | `GET /health/ready` responde 503 com o banco desligado e 200 com ele ligado |
| Dockerfile multi-stage | `docker build .` gera imagem que roda como usuário `node` (`docker run ... whoami` = `node`) |
| Hooks locais (lefthook) | Commit com erro de lint é recusado pelo pre-commit |
| Cobertura com piso | `npm run verify` falha se a cobertura de linhas cair abaixo de 80% |

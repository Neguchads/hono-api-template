import { Hono } from 'hono';
import { type AppEnv, ok } from '../../shared/envelope.ts';

// Fora do prefixo /api/v1: versionar a API não muda a configuração do host.
// Com banco, /health/ready passa a fazer ping nele.
export const healthRoutes = new Hono<AppEnv>()
  .get('/live', (c) => ok(c, { status: 'ok', uptimeSeconds: Math.round(process.uptime()) }))
  .get('/ready', (c) => ok(c, { status: 'ok' }));

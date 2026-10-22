import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { env } from './config/env.ts';
import { createLogger } from './shared/logger.ts';

const logger = createLogger();
const app = createApp({ logger });

const server = serve({ fetch: app.fetch, port: env.PORT }, (info) => {
  logger.info('server started', { port: info.port, nodeEnv: env.NODE_ENV });
});

// Encerra com elegância no Ctrl+C e no SIGTERM do host.
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    logger.info('server stopping', { signal });
    server.close(() => process.exit(0));
  });
}

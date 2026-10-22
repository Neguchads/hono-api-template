import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { requestId } from 'hono/request-id';
import { secureHeaders } from 'hono/secure-headers';
import { healthRoutes } from './modules/health/health.routes.ts';
import { createItemsRoutes } from './modules/items/items.routes.ts';
import { type AppEnv, failure } from './shared/envelope.ts';
import { fails } from './shared/errors.ts';
import { errorHandler, notFoundHandler, requestContext, requestLogger } from './shared/http.ts';
import { createLogger, type Logger } from './shared/logger.ts';

export const maxBodyBytes = 1024 * 1024;

// Montagem única da app: main.ts e os testes chamam esta mesma função.
export function createApp(options: { logger?: Logger } = {}) {
  const logger = options.logger ?? createLogger();

  const api = new Hono<AppEnv>()
    .use(
      bodyLimit({
        maxSize: maxBodyBytes,
        onError: (c) => failure(c, fails('payload-too-large')),
      }),
    )
    .route('/items', createItemsRoutes());

  return new Hono<AppEnv>()
    .use(requestId())
    .use(requestContext)
    .use(requestLogger(logger))
    .use(secureHeaders())
    .route('/health', healthRoutes)
    .route('/api/v1', api)
    .notFound(notFoundHandler)
    .onError(errorHandler);
}

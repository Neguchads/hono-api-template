import type { Context, ErrorHandler, MiddlewareHandler, NotFoundHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { routePath } from 'hono/route';
import { type AppEnv, failure } from './envelope.ts';
import { AppError, codeForStatus, fails } from './errors.ts';
import type { Logger } from './logger.ts';
import { runWithRequestContext } from './request-context.ts';

// Coloca o requestId (já resolvido pelo middleware requestId do Hono) no AsyncLocalStorage.
export const requestContext: MiddlewareHandler<AppEnv> = (c, next) =>
  runWithRequestContext({ requestId: c.get('requestId') }, next);

// Uma linha por resposta: 4xx = warn, 5xx = error com stack. Health só loga quando falha.
export function requestLogger(logger: Logger): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const startedAt = performance.now();
    await next();
    if (c.req.path.startsWith('/health') && c.res.status < 400) return;
    const status = c.res.status;
    const fields = {
      method: c.req.method,
      route: routePath(c, -1),
      status,
      durationMs: Math.round(performance.now() - startedAt),
    };
    if (status >= 500)
      logger.error('request failed', {
        ...fields,
        error: c.get('unhandledError'),
      });
    else if (status >= 400) logger.warn('request rejected', fields);
    else logger.info('request completed', fields);
  };
}

export const notFoundHandler: NotFoundHandler<AppEnv> = (c) => failure(c, fails('not-found'));

// Erro conhecido vira envelope com o código do catálogo; o resto vira 500 genérico.
export const errorHandler: ErrorHandler<AppEnv> = (error, c) => {
  if (error instanceof AppError) {
    if (error.status >= 500) c.set('unhandledError', error);
    return failure(c, error);
  }
  if (error instanceof HTTPException && error.status >= 400 && error.status < 500) {
    const response = failure(c, fails(codeForStatus(error.status)));
    copyExceptionHeaders(error, response);
    return response;
  }
  return internalError(c, error);
};

// Um middleware (ex.: basicAuth) pode anexar headers à exceção, como o WWW-Authenticate do 401.
// Lista de permitidos: o corpo é sempre o envelope, então headers do corpo original
// (Content-Encoding, ETag) e cookies não passam.
const forwardedHeaders = new Set(['www-authenticate', 'retry-after', 'allow', 'cache-control']);

function copyExceptionHeaders(error: HTTPException, response: Response) {
  for (const [name, value] of error.res?.headers ?? []) {
    if (forwardedHeaders.has(name)) response.headers.set(name, value);
  }
}

function internalError(c: Context<AppEnv>, error: unknown) {
  c.set('unhandledError', error);
  return failure(c, fails('internal'));
}

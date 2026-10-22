import { env } from '../config/env.ts';
import { currentRequestId } from './request-context.ts';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';
type Threshold = LogLevel | 'silent';

const levelWeight: Record<Threshold, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  silent: 100,
};

// Trechos de chave (normalizada: minúscula, sem - e _) que nunca vão para o log.
// Basta conter o trecho: newPassword, x-api-key e sessionToken também saem escondidos.
const sensitiveFragments = [
  'password',
  'passwd',
  'secret',
  'token',
  'apikey',
  'authorization',
  'cookie',
  'privatekey',
  'credential',
  'session',
  'jwt',
  'cpf',
];

const maxDepth = 6;
const maxArrayItems = 20;
export const redacted = '[REDACTED]';

function isSensitiveKey(key: string): boolean {
  const normalized = key.toLowerCase().replaceAll(/[-_]/g, '');
  return sensitiveFragments.some((fragment) => normalized.includes(fragment));
}

export function redact(value: unknown, depth = 0): unknown {
  if (typeof value === 'bigint') return value.toString();
  if (value === null || typeof value !== 'object') return value;
  if (depth >= maxDepth) return '[MAX_DEPTH]';
  if (value instanceof Date) return value.toISOString();
  if (value instanceof Map) return redact(Object.fromEntries(value), depth);
  if (value instanceof Set) return redact([...value], depth);
  if (value instanceof Error) return serializeError(value, depth);
  if (Array.isArray(value)) {
    const items = value.slice(0, maxArrayItems).map((item) => redact(item, depth + 1));
    if (value.length > maxArrayItems) items.push(`[+${value.length - maxArrayItems} items]`);
    return items;
  }
  return redactObject(value, depth);
}

// Allowlist: erros de clientes HTTP carregam config, request e response com headers e corpo.
// Só campos conhecidos e seguros vão para o log; a causa passa pelo mesmo filtro.
function serializeError(error: Error, depth: number): Record<string, unknown> {
  const output: Record<string, unknown> = { name: error.name, message: error.message, stack: error.stack };
  for (const key of ['code', 'status', 'statusCode'] as const) {
    // Lê só o valor guardado: um getter do erro não roda (nem lança) dentro do logger.
    const item: unknown = Object.getOwnPropertyDescriptor(error, key)?.value;
    if (typeof item === 'string' || typeof item === 'number') output[key] = item;
  }
  if (error.cause instanceof Error) output.cause = redact(error.cause, depth + 1);
  else if (error.cause !== undefined && error.cause !== null) {
    output.cause = typeof error.cause === 'object' ? '[non-error cause]' : String(error.cause);
  }
  return output;
}

function redactObject(value: object, depth: number): Record<string, unknown> {
  const output: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    output[key] = isSensitiveKey(key) ? redacted : redact(item, depth + 1);
  }
  return output;
}

export type LogSink = (line: string) => void;

export type Logger = Record<LogLevel, (message: string, fields?: Record<string, unknown>) => void>;

// Uma linha JSON por evento; o requestId da requisição atual entra sozinho.
export function createLogger(options: { level?: Threshold; sink?: LogSink } = {}): Logger {
  const threshold = levelWeight[options.level ?? env.LOG_LEVEL];
  const sink = options.sink ?? ((line: string) => process.stdout.write(`${line}\n`));
  const write = (level: LogLevel, message: string, fields: Record<string, unknown> = {}) => {
    if (levelWeight[level] < threshold) return;
    // Campos do chamador primeiro: time, level, message e requestId não podem ser sobrescritos.
    const entry = {
      ...redactObject(fields, 0),
      time: new Date().toISOString(),
      level,
      message,
      requestId: currentRequestId(),
    };
    sink(JSON.stringify(entry));
  };
  return {
    debug: (message, fields) => write('debug', message, fields),
    info: (message, fields) => write('info', message, fields),
    warn: (message, fields) => write('warn', message, fields),
    error: (message, fields) => write('error', message, fields),
  };
}

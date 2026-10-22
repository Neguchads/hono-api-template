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

// Chaves normalizadas (minúsculas, sem - e _) que nunca vão para o log.
const sensitiveKeys = new Set([
  'password',
  'passwd',
  'secret',
  'token',
  'accesstoken',
  'refreshtoken',
  'idtoken',
  'apikey',
  'authorization',
  'cookie',
  'setcookie',
  'clientsecret',
  'privatekey',
  'cpf',
]);

const maxDepth = 6;
const maxArrayItems = 20;
export const redacted = '[REDACTED]';

function normalizeKey(key: string): string {
  return key.toLowerCase().replaceAll(/[-_]/g, '');
}

export function redact(value: unknown, depth = 0): unknown {
  if (value === null || typeof value !== 'object') return value;
  if (depth >= maxDepth) return '[MAX_DEPTH]';
  if (value instanceof Error) return { name: value.name, message: value.message, stack: value.stack };
  if (Array.isArray(value)) {
    const items = value.slice(0, maxArrayItems).map((item) => redact(item, depth + 1));
    if (value.length > maxArrayItems) items.push(`[+${value.length - maxArrayItems} items]`);
    return items;
  }
  return redactObject(value, depth);
}

function redactObject(value: object, depth: number): Record<string, unknown> {
  const output: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    output[key] = sensitiveKeys.has(normalizeKey(key)) ? redacted : redact(item, depth + 1);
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
    const entry = {
      time: new Date().toISOString(),
      level,
      message,
      requestId: currentRequestId(),
      ...redactObject(fields, 0),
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

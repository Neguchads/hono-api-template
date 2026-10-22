// Catálogo de erros: o código é o contrato com o cliente; a mensagem é fixa e não vem da exceção.
// Dois erros dividem um código quando a próxima ação do cliente é a mesma.
export const errorCatalogue = {
  'bad-request': { status: 400, message: 'The request is malformed.' },
  unauthorized: { status: 401, message: 'Authentication is required.' },
  forbidden: { status: 403, message: 'You do not have permission to do this.' },
  'not-found': { status: 404, message: 'The resource was not found.' },
  conflict: {
    status: 409,
    message: 'The request conflicts with the current state.',
  },
  'payload-too-large': {
    status: 413,
    message: 'The request body is too large.',
  },
  unprocessable: { status: 422, message: 'Some fields are invalid.' },
  'too-many-requests': {
    status: 429,
    message: 'Too many requests. Try again later.',
  },
  internal: {
    status: 500,
    message: 'Something went wrong. Report the requestId if it persists.',
  },
} as const;

export type ErrorCode = keyof typeof errorCatalogue;
export type ErrorStatus = (typeof errorCatalogue)[ErrorCode]['status'];

export type FieldError = { path: string; code: string; message: string };

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: ErrorStatus;
  readonly fields: FieldError[] | undefined;

  constructor(code: ErrorCode, fields?: FieldError[]) {
    super(errorCatalogue[code].message);
    this.name = 'AppError';
    this.code = code;
    this.status = errorCatalogue[code].status;
    this.fields = fields;
  }
}

export function fails(code: ErrorCode, fields?: FieldError[]): AppError {
  return new AppError(code, fields);
}

// Traduz status HTTP de erros do framework (ex.: 413 do bodyLimit) para o catálogo.
export function codeForStatus(status: number): ErrorCode {
  for (const code of Object.keys(errorCatalogue)) {
    if (isErrorCode(code) && errorCatalogue[code].status === status) return code;
  }
  return status >= 500 ? 'internal' : 'bad-request';
}

function isErrorCode(value: string): value is ErrorCode {
  return Object.hasOwn(errorCatalogue, value);
}

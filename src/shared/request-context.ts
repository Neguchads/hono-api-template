import { AsyncLocalStorage } from 'node:async_hooks';

// Guarda o requestId da requisição atual; o logger lê daqui sem precisar recebê-lo por parâmetro.
type RequestContext = { requestId: string };

const storage = new AsyncLocalStorage<RequestContext>();

export function runWithRequestContext<T>(context: RequestContext, callback: () => T): T {
  return storage.run(context, callback);
}

export function currentRequestId(): string | undefined {
  return storage.getStore()?.requestId;
}

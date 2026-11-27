import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";

const requestContext = new AsyncLocalStorage<string>();

export function withAuditRequestId(next: () => void, requestId = randomUUID()): void {
  requestContext.run(requestId, next);
}

export function getAuditRequestId(): string | undefined {
  return requestContext.getStore();
}

import type { Prisma } from "@prisma/client";
import { getAuditRequestId } from "./audit-context.js";

type AuditRecord = {
  actorId?: string;
  action: string;
  targetType: string;
  targetId: string;
  requestId?: string;
  before?: Prisma.InputJsonValue;
  after?: Prisma.InputJsonValue;
};

export async function recordAudit(
  transaction: Prisma.TransactionClient,
  record: AuditRecord,
): Promise<void> {
  await transaction.auditLog.create({
    data: {
      actorId: record.actorId,
      action: record.action,
      targetType: record.targetType,
      targetId: record.targetId,
      requestId: record.requestId ?? getAuditRequestId(),
      before: record.before ?? {},
      after: record.after ?? {},
    },
  });
}

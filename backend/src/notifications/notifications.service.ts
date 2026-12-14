import { notificationRoles } from "../auth/authorization-permissions.js";
import { Injectable } from "@nestjs/common";
import type { Notification, Prisma } from "@prisma/client";
import type { PageQueryDto } from "../rooms/room-query.dto.js";
import { AppException } from "../shared/errors/app.exception.js";
import { ErrorCode } from "../shared/errors/error-codes.js";
import { PrismaService } from "../prisma.service.js";
import { CampusChanges } from "../shared/events/campus-changes.js";

export type NotificationDetails = {
  type: string;
  data?: Prisma.InputJsonObject;
};

export type NotificationResponse = {
  id: string;
  type: string;
  data: Prisma.JsonValue;
  isRead: boolean;
  createdAt: string;
};

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly changes: CampusChanges,
  ) {}

  async createInTransaction(
    transaction: Prisma.TransactionClient,
    userId: string,
    details: NotificationDetails,
  ) {
    const notification = await transaction.notification.create({
      data: { userId, ...details },
    });
    return this.toResponse(notification);
  }

  async notifyStaff(
    transaction: Prisma.TransactionClient,
    details: NotificationDetails,
    alreadyNotifiedUserId?: string,
  ): Promise<string[]> {
    const recipients = await transaction.user.findMany({
      where: {
        role: { in: notificationRoles(details.type) },
        status: "APPROVED",
        id: { not: alreadyNotifiedUserId },
      },
      select: { id: true },
    });
    if (recipients.length) {
      await transaction.notification.createMany({
        data: recipients.map(({ id }) => ({
          userId: id,
          ...details,
        })),
      });
    }
    return recipients.map(({ id }) => id);
  }

  async notifyEveryone(
    transaction: Prisma.TransactionClient,
    details: NotificationDetails,
  ): Promise<string[]> {
    const users = await transaction.user.findMany({
      where: { status: "APPROVED" },
      select: { id: true },
    });
    await transaction.notification.createMany({
      data: users.map(({ id }) => ({ userId: id, ...details })),
    });
    return users.map(({ id }) => id);
  }

  publishFor(userIds: string[]): void {
    for (const userId of new Set(userIds)) {
      this.changes.publish({ kind: "notifications.changed", userId });
    }
  }

  async listForUser(userId: string, query?: PageQueryDto) {
    const where = { userId };
    const [notifications, total] = await this.prisma.$transaction(
      [
        this.prisma.notification.findMany({
          where,
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          ...(query
            ? { skip: (query.page - 1) * query.pageSize, take: query.pageSize }
            : {}),
        }),
        this.prisma.notification.count({ where }),
      ],
      { isolationLevel: "RepeatableRead" },
    );
    return {
      notifications: notifications.map((notification) =>
        this.toResponse(notification),
      ),
      ...(query ? { total, page: query.page, pageSize: query.pageSize } : {}),
    };
  }

  async markAllRead(userId: string) {
    const result = await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
    if (result.count) this.publishFor([userId]);
    return { count: result.count };
  }

  async markRead(
    notificationId: string,
    userId: string,
  ): Promise<NotificationResponse> {
    const notification = await this.prisma.$transaction(async (transaction) => {
      await transaction.$queryRaw`SELECT "id" FROM "Notification"
        WHERE "id" = ${notificationId} AND "userId" = ${userId} FOR UPDATE`;
      const owned = await transaction.notification.findFirst({
        where: { id: notificationId, userId },
      });
      if (!owned)
        throw new AppException(
          404,
          ErrorCode.NOT_FOUND,
          "Notification not found",
        );
      if (owned.isRead) return owned;
      return transaction.notification.update({
        where: { id: notificationId },
        data: { isRead: true },
      });
    });
    this.publishFor([userId]);
    return this.toResponse(notification);
  }

  async delete(
    notificationId: string,
    userId: string,
  ): Promise<{ message: string }> {
    const result = await this.prisma.notification.deleteMany({
      where: { id: notificationId, userId },
    });
    if (!result.count)
      throw new AppException(
        404,
        ErrorCode.NOT_FOUND,
        "Notification not found",
      );
    this.publishFor([userId]);
    return { message: "Notification deleted successfully" };
  }

  private toResponse(notification: Notification): NotificationResponse {
    return {
      id: notification.id,
      type: notification.type,
      data: notification.data,
      isRead: notification.isRead,
      createdAt: notification.createdAt.toISOString(),
    };
  }
}

import { Injectable } from "@nestjs/common";
import type { Notification, Prisma } from "@prisma/client";
import type { PageQueryDto } from "../rooms/room-query.dto.js";
import { AppException } from "../common/errors/app.exception.js";
import { ErrorCode } from "../common/errors/error-codes.js";
import { PrismaService } from "../prisma.service.js";
import { CampusChanges } from "../bookings/campus-changes.js";

export type NotificationDetails = {
  type?: string;
  targetType?: "user" | "booking" | "room" | "api-key";
  targetId?: string;
  data?: Prisma.InputJsonObject;
};

export type NotificationResponse = {
  id: string;
  title: string;
  message: string;
  type: string | null;
  targetType: string | null;
  targetId: string | null;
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

  async create(
    userId: string,
    title: string,
    message: string,
    details: NotificationDetails = {},
  ) {
    const notification = await this.prisma.notification.create({
      data: { userId, title, message, ...details },
    });
    this.publishFor([userId]);
    return this.toResponse(notification);
  }

  async createInTransaction(
    transaction: Prisma.TransactionClient,
    userId: string,
    title: string,
    message: string,
    details: NotificationDetails = {},
  ) {
    const notification = await transaction.notification.create({
      data: { userId, title, message, ...details },
    });
    return this.toResponse(notification);
  }

  async notifyAdmins(
    transaction: Prisma.TransactionClient,
    title: string,
    message: string,
    details: NotificationDetails,
    alreadyNotifiedUserId?: string,
  ): Promise<string[]> {
    const admins = await transaction.user.findMany({
      where: { role: "ADMIN", status: "APPROVED", id: { not: alreadyNotifiedUserId } },
      select: { id: true },
    });
    if (admins.length) {
      await transaction.notification.createMany({
        data: admins.map(({ id }) => ({
          userId: id,
          title,
          message,
          ...details,
        })),
      });
    }
    return admins.map(({ id }) => id);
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
      title: notification.title,
      message: notification.message,
      type: notification.type,
      targetType: notification.targetType,
      targetId: notification.targetId,
      data: notification.data,
      isRead: notification.isRead,
      createdAt: notification.createdAt.toISOString(),
    };
  }
}

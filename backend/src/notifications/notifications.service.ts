import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PageQueryDto } from '../rooms/room-query.dto.js';
import { AppException } from '../common/errors/app.exception.js';
import { ErrorCode } from '../common/errors/error-codes.js';
import { PrismaService } from '../prisma.service.js';

export type NotificationResponse = {
  id: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
};

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    userId: string,
    title: string,
    message: string,
  ): Promise<NotificationResponse> {
    const notification = await this.prisma.notification.create({
      data: { userId, title, message },
    });
    return this.toResponse(notification);
  }

  async createInTransaction(
    transaction: Prisma.TransactionClient,
    userId: string,
    title: string,
    message: string,
  ): Promise<NotificationResponse> {
    const notification = await transaction.notification.create({
      data: { userId, title, message },
    });
    return this.toResponse(notification);
  }

  async listForUser(userId: string, query?: PageQueryDto): Promise<{ notifications: NotificationResponse[]; total?: number; page?: number; pageSize?: number }> {
    if (!query) {
      const notifications = await this.prisma.notification.findMany({
        where: { userId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      });
      return { notifications: notifications.map((notification) => this.toResponse(notification)) };
    }
    const where = { userId };
    const [notifications, total] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.notification.count({ where }),
    ]);
    return { notifications: notifications.map((notification) => this.toResponse(notification)), total, page: query.page, pageSize: query.pageSize };
  }

  async markRead(
    notificationId: string,
    userId: string,
  ): Promise<NotificationResponse> {
    const result = await this.prisma.notification.updateMany({
      where: { id: notificationId, userId },
      data: { isRead: true },
    });
    if (result.count === 0) {
      throw new AppException(404, ErrorCode.NOT_FOUND, 'Notification not found');
    }

    return this.getOwnedNotification(notificationId, userId);
  }

  async delete(notificationId: string, userId: string): Promise<{ message: string }> {
    const result = await this.prisma.notification.deleteMany({
      where: { id: notificationId, userId },
    });
    if (result.count === 0) {
      throw new AppException(404, ErrorCode.NOT_FOUND, 'Notification not found');
    }
    return { message: 'Notification deleted successfully' };
  }

  private async getOwnedNotification(
    notificationId: string,
    userId: string,
  ): Promise<NotificationResponse> {
    const notification = await this.prisma.notification.findFirst({
      where: { id: notificationId, userId },
    });
    if (!notification) {
      throw new AppException(404, ErrorCode.NOT_FOUND, 'Notification not found');
    }
    return this.toResponse(notification);
  }

  private toResponse(notification: {
    id: string;
    title: string;
    message: string;
    isRead: boolean;
    createdAt: Date;
  }): NotificationResponse {
    return {
      id: notification.id,
      title: notification.title,
      message: notification.message,
      isRead: notification.isRead,
      createdAt: notification.createdAt.toISOString(),
    };
  }
}

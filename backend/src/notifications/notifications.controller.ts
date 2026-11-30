import {
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import {
  ApiCookieAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { ApiErrorDto } from "../common/errors/api-error.dto.js";
import { CurrentUser } from "../auth/decorators.js";
import { SessionGuard } from "../auth/session.guard.js";
import { PageQueryDto } from "../rooms/room-query.dto.js";
import type { AuthenticatedUser } from "../auth/authorization.types.js";
import type { Request } from "express";
import {
  NotificationResponse,
  NotificationsService,
} from "./notifications.service.js";

@ApiTags("notifications")
@Controller("notifications")
@UseGuards(SessionGuard)
@ApiCookieAuth()
@ApiUnauthorizedResponse({ type: ApiErrorDto })
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: "List notifications for the current user" })
  @ApiOkResponse({
    schema: {
      example: {
        notifications: [
          {
            id: "notification-uuid",
            title: "Booking cancelled",
            message: "Your booking was cancelled.",
            type: "booking.cancelled",
            targetType: "booking",
            targetId: "booking-uuid",
            data: { roomName: "Meeting Room A", reason: "admin.cancelled" },
            isRead: false,
            createdAt: "2026-11-27T09:00:00.000Z",
          },
        ],
        total: 1,
        page: 1,
        pageSize: 20,
      },
    },
  })
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: PageQueryDto,
    @Req() request: Request,
  ): Promise<{
    notifications: NotificationResponse[];
    total?: number;
    page?: number;
    pageSize?: number;
  }> {
    const paginated = "page" in request.query || "pageSize" in request.query;
    return this.notificationsService.listForUser(
      user.id,
      paginated ? query : undefined,
    );
  }

  @Patch("read-all")
  @ApiOperation({ summary: "Mark all current-user notifications as read" })
  markAllRead(@CurrentUser() user: AuthenticatedUser) {
    return this.notificationsService.markAllRead(user.id);
  }

  @Patch(":id/read")
  @ApiOperation({ summary: "Mark an owned notification as read" })
  @ApiOkResponse({ schema: { example: { isRead: true } } })
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  markRead(
    @Param("id") notificationId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<NotificationResponse> {
    return this.notificationsService.markRead(notificationId, user.id);
  }

  @Delete(":id")
  @ApiOperation({ summary: "Delete an owned notification" })
  @ApiOkResponse({
    schema: { example: { message: "Notification deleted successfully" } },
  })
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  delete(
    @Param("id") notificationId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ message: string }> {
    return this.notificationsService.delete(notificationId, user.id);
  }
}

import { Module } from "@nestjs/common";
import { createObserveModule } from "@nestjs/observe";

import { AppController } from "./app.controller.js";
import { AppService } from "./app.service.js";
import { ReadyController } from "./ready.controller.js";
import { PrismaModule } from "./prisma.module.js";
import { PrismaService } from "./prisma.service.js";

import { AuthModule } from "./auth/auth.module.js";
import { AuthController } from "./auth/auth.controller.js";
import { AdminController } from "./auth/admin.controller.js";
import { SessionGuard } from "./auth/session.guard.js";
import { RolesGuard } from "./auth/roles.guard.js";
import { AccountStatusGuard } from "./auth/account-status.guard.js";
import { SessionCleanupService } from "./auth/session-cleanup.service.js";

import { RoomsController } from "./rooms/rooms.controller.js";
import { RoomsService } from "./rooms/rooms.service.js";
import { RoomTransferService } from "./rooms/room-transfer.service.js";
import { RoomFilesController } from "./files/room-files.controller.js";

import { BookingsController } from "./bookings/bookings.controller.js";
import { BookingsService } from "./bookings/bookings.service.js";
import { BookingReviewService } from "./bookings/booking-review.service.js";
import { CampusChangesModule } from "./bookings/campus-changes.js";

import { NotificationsController } from "./notifications/notifications.controller.js";
import { RealtimeModule } from "./realtime/realtime.module.js";
import { AnalyticsController } from "./analytics/analytics.controller.js";
import { AnalyticsService } from "./analytics/analytics.service.js";

import { ApiKeysController } from "./api-keys/api-keys.controller.js";
import { ApiKeysService } from "./api-keys/api-keys.service.js";
import { ApiKeyGuard } from "./api-keys/api-key.guard.js";
import { ApiKeyRateLimitService } from "./api-keys/rate-limit.service.js";
import { PublicApiController } from "./public-api/public-api.controller.js";

import { AuditLogController } from "./common/audit-log.controller.js";

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    CampusChangesModule,
    PrismaModule,
    RealtimeModule,
    AuthModule,
    // Monitoring is optional; local development needs no external account.
    ...(process.env.OBSERVE_APP_KEY && process.env.OBSERVE_APP_SECRET
      ? [
          ObserveModule.forRoot({
            appKey: process.env.OBSERVE_APP_KEY,
            appSecret: process.env.OBSERVE_APP_SECRET,
            serviceId: "backend",
          }),
        ]
      : []),
  ],
  controllers: [
    RoomFilesController,
    AnalyticsController,
    BookingsController,
    AppController,
    AuthController,
    AdminController,
    NotificationsController,
    ApiKeysController,
    ReadyController,
    AuditLogController,
    RoomsController,
    PublicApiController,
  ],
  providers: [
    AnalyticsService,
    SessionCleanupService,
    BookingsService,
    BookingReviewService,
    RoomTransferService,
    AppService,
    SessionGuard,
    RolesGuard,
    AccountStatusGuard,
    ApiKeysService,
    ApiKeyGuard,
    RoomsService,
    {
      provide: ApiKeyRateLimitService,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) => new ApiKeyRateLimitService(prisma),
    },
  ],
})
export class AppModule {}

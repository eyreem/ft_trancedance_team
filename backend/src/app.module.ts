import { Module } from "@nestjs/common";
import { createObserveModule } from "@nestjs/observe";
import { AppController } from "./app.controller.js";
import { AppService } from "./app.service.js";
import { AuthController } from "./auth/auth.controller.js";
import { AuthService } from "./auth/auth.service.js";
import { PrismaModule } from "./prisma.module.js";
import { AccountStatusGuard } from "./auth/account-status.guard.js";
import { RolesGuard } from "./auth/roles.guard.js";
import { SessionGuard } from "./auth/session.guard.js";
import { AdminController } from "./auth/admin.controller.js";
import { NotificationsController } from "./notifications/notifications.controller.js";
import { NotificationsService } from "./notifications/notifications.service.js";
import { ApiKeysController } from "./api-keys/api-keys.controller.js";
import { ApiKeysService } from "./api-keys/api-keys.service.js";
import { ApiKeyGuard } from "./api-keys/api-key.guard.js";
import { ReadyController } from "./ready.controller.js";
import { RoomsController } from "./rooms/rooms.controller.js";
import { RealtimeModule } from "./realtime/realtime.module.js";
import { ApiKeyRateLimitService } from "./api-keys/rate-limit.service.js";
import { PublicApiController } from "./public-api/public-api.controller.js";
import { RoomsService } from "./rooms/rooms.service.js";
import { BookingsService } from "./bookings/bookings.service.js";

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    PrismaModule,
    RealtimeModule,
    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com,
    // then run `npx @nestjs/observe link` to write your key pair into .env.
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? "YOUR_APP_KEY",
      appSecret: process.env.OBSERVE_APP_SECRET ?? "YOUR_APP_SECRET",
      serviceId: "backend",
    }),
  ],
  controllers: [
    AppController,
    AuthController,
    AdminController,
    NotificationsController,
    ApiKeysController,
    ReadyController,
    RoomsController,
    PublicApiController,
  ],
  providers: [
    AppService,
    AuthService,
    SessionGuard,
    RolesGuard,
    AccountStatusGuard,
    NotificationsService,
    ApiKeysService,
    ApiKeyGuard,
    ApiKeyRateLimitService,
    RoomsService,
    BookingsService,
  ],
})
export class AppModule {}

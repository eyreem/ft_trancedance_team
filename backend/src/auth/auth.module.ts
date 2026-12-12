import { CampusChangesModule } from "../shared/events/campus-changes.js";
import { Module } from "@nestjs/common";
import { PrismaModule } from "../prisma.module.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import { AuthService } from "./auth.service.js";
import { LoginRateLimitService } from "./login-rate-limit.service.js";
import { InitialAdminService } from "./initial-admin.service.js";

@Module({
  imports: [PrismaModule, CampusChangesModule],
  providers: [
    AuthService,
    LoginRateLimitService,
    NotificationsService,
    InitialAdminService,
  ],
  exports: [AuthService, NotificationsService, InitialAdminService],
})
export class AuthModule {}

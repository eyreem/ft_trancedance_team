import { Module } from "@nestjs/common";
import { PrismaModule } from "../prisma.module.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import { AuthService } from "./auth.service.js";
import { LoginRateLimitService } from "./login-rate-limit.service.js";

@Module({
  imports: [PrismaModule],
  providers: [AuthService, LoginRateLimitService, NotificationsService],
  exports: [AuthService, NotificationsService],
})
export class AuthModule {}

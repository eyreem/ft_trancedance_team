import { Module } from "@nestjs/common";
import { PrismaModule } from "../prisma.module.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import { AuthService } from "./auth.service.js";
import { LoginRateLimitService } from "./login-rate-limit.service.js";
import { AdminBootstrapService } from "./admin-bootstrap.service.js";

@Module({
  imports: [PrismaModule],
  providers: [
    AuthService,
    LoginRateLimitService,
    NotificationsService,
    AdminBootstrapService,
  ],
  exports: [AuthService, NotificationsService, AdminBootstrapService],
})
export class AuthModule {}

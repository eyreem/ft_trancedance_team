import { CampusChangesModule } from "../bookings/campus-changes.js";
import { Module } from "@nestjs/common";
import { PrismaModule } from "../prisma.module.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import { AuthService } from "./auth.service.js";
import { LoginRateLimitService } from "./login-rate-limit.service.js";
import { AdminBootstrapService } from "./admin-bootstrap.service.js";
import { PrismaService } from "../prisma.service.js";

@Module({
  imports: [PrismaModule, CampusChangesModule],
  providers: [
    AuthService,
    {
      provide: LoginRateLimitService,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) => new LoginRateLimitService(prisma),
    },
    NotificationsService,
    AdminBootstrapService,
  ],
  exports: [AuthService, NotificationsService, AdminBootstrapService],
})
export class AuthModule {}

import { Controller, Get, Query, UseGuards } from "@nestjs/common";
import { ApiCookieAuth, ApiOkResponse, ApiTags } from "@nestjs/swagger";
import { Roles } from "../auth/decorators.js";
import { AccountStatusGuard } from "../auth/account-status.guard.js";
import { RolesGuard } from "../auth/roles.guard.js";
import { SessionGuard } from "../auth/session.guard.js";
import { PrismaService } from "../prisma.service.js";
import { PageQueryDto } from "../rooms/room-query.dto.js";

@ApiTags("audit-log")
@Controller("admin/audit-logs")
@UseGuards(SessionGuard, AccountStatusGuard, RolesGuard)
@ApiCookieAuth()
@Roles("ADMIN")
export class AuditLogController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOkResponse({ description: "Paginated sensitive administrative actions." })
  async list(
    @Query() query: PageQueryDto,
  ) {
    const [events, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.auditLog.count(),
    ]);
    return { events, total, page: query.page, pageSize: query.pageSize };
  }
}

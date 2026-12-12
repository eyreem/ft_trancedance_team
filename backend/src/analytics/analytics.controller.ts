import {
  Controller,
  Get,
  Header,
  Param,
  Query,
  UseGuards,
} from "@nestjs/common";
import { stringify } from "csv-stringify/sync";
import { CurrentUser, Roles } from "../auth/auth.decorators.js";
import { SessionGuard } from "../auth/session.guard.js";
import { AccountStatusGuard } from "../auth/account-status.guard.js";
import { RolesGuard } from "../auth/roles.guard.js";
import type { AuthenticatedUser } from "../auth/authorization.types.js";
import { AnalyticsService } from "./analytics.service.js";
import { CampusQuery, ReportRange } from "./analytics-report-query.js";

@Controller("analytics")
@UseGuards(SessionGuard, AccountStatusGuard, RolesGuard)
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get("campus")
  @Roles("ADMIN")
  campus(@Query() query: CampusQuery) {
    return this.analytics.campus(query);
  }

  @Get("campus/export.json")
  @Roles("ADMIN")
  @Header("Content-Disposition", 'attachment; filename="campus.json"')
  exportJson(@Query() query: CampusQuery) {
    return this.analytics.campus(query);
  }

  @Get("campus/export.csv")
  @Roles("ADMIN")
  @Header("Content-Type", "text/csv; charset=utf-8")
  @Header("Content-Disposition", 'attachment; filename="campus.csv"')
  async exportCsv(@Query() query: CampusQuery) {
    const report = await this.analytics.campus(query);
    return stringify(report.byRoom, {
      header: true,
      columns: [
        "id",
        "name",
        "type",
        "confirmed",
        "cancelled",
        "occupiedHours",
        "utilization",
      ],
      escape_formulas: true,
    });
  }

  @Get("users/:userId")
  @Roles("ADMIN")
  userActivity(@Param("userId") userId: string, @Query() query: ReportRange) {
    return this.analytics.activity(userId, query);
  }

  @Get("me")
  personal(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ReportRange,
  ) {
    return this.analytics.activity(user.id, query);
  }
}

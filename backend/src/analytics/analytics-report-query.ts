import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsIn, IsISO8601, IsOptional, IsUUID, Matches } from "class-validator";
import { AppException } from "../shared/errors/app.exception.js";
import { ErrorCode } from "../shared/errors/error-codes.js";
import { addDays, campusDate, campusMidnight, campusWeek } from "../bookings/booking-time.js";

export class ReportRange {
  @ApiPropertyOptional({ format: "date-time", type: String })
  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(/(Z|[+-]\d\d:\d\d)$/)
  from?: string;
  @ApiPropertyOptional({ format: "date-time", type: String })
  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(/(Z|[+-]\d\d:\d\d)$/)
  to?: string;
}

export class CampusQuery extends ReportRange {
  @ApiPropertyOptional({ format: "uuid" })
  @IsOptional()
  @IsUUID()
  roomId?: string;
  @ApiPropertyOptional({ enum: ["study", "meeting"] })
  @IsOptional()
  @IsIn(["study", "meeting"])
  type?: "study" | "meeting";
}

export function reportRange(query: ReportRange, now = new Date()) {
  const day = 86_400_000;
  const to = query.to ? new Date(query.to) : campusMidnight(addDays(campusDate(now), 1));
  const from = query.from
    ? new Date(query.from)
    : campusWeek(query.to ? new Date(to.getTime() - 1) : now).from;
  const duration = to.getTime() - from.getTime();
  if (!(duration > 0 && duration <= 366 * day)) {
    throw new AppException(
      400,
      ErrorCode.VALIDATION_ERROR,
      "Choose an increasing range of up to 366 days",
    );
  }
  return { from, to };
}

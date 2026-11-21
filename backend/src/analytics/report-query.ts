import { IsIn, IsISO8601, IsOptional, IsUUID, Matches } from "class-validator";
import { AppException } from "../common/errors/app.exception.js";
import { ErrorCode } from "../common/errors/error-codes.js";

export class ReportRange {
  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(/(Z|[+-]\d\d:\d\d)$/)
  from?: string;
  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(/(Z|[+-]\d\d:\d\d)$/)
  to?: string;
}

export class CampusQuery extends ReportRange {
  @IsOptional() @IsUUID() roomId?: string;
  @IsOptional() @IsIn(["study", "meeting"]) type?: "study" | "meeting";
}

export function reportRange(query: ReportRange) {
  const day = 86_400_000;
  const to = query.to ? new Date(query.to) : new Date();
  const from = query.from
    ? new Date(query.from)
    : new Date(to.getTime() - 30 * day);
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

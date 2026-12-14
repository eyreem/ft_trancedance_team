import {
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { createHash } from "node:crypto";
import type { Request, Response } from "express";
import { AppException } from "../errors/app.exception.js";
import { ErrorCode } from "../errors/error-codes.js";
import {
  normalizeIpAddress,
  RateLimitBucketService,
  readPositiveInteger,
} from "./rate-limit-bucket.service.js";

const DEFAULT_IP_RATE_LIMIT = 200;
const DEFAULT_IP_RATE_WINDOW_MS = 60_000;
const SKIP_IP_RATE_LIMIT = "skip-ip-rate-limit";

export const SkipIpRateLimit = () => SetMetadata(SKIP_IP_RATE_LIMIT, true);

@Injectable()
export class IpRateLimitGuard implements CanActivate {
  private readonly limit = readPositiveInteger(
    process.env.IP_RATE_LIMIT,
    DEFAULT_IP_RATE_LIMIT,
  );
  private readonly windowMs = readPositiveInteger(
    process.env.IP_RATE_WINDOW_MS,
    DEFAULT_IP_RATE_WINDOW_MS,
  );

  constructor(
    private readonly rateLimits: RateLimitBucketService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== "http") return true;
    if (this.reflector.get<boolean>(SKIP_IP_RATE_LIMIT, context.getHandler()))
      return true;

    const request = context.switchToHttp().getRequest<Request>();
    const response = context.switchToHttp().getResponse<Response>();
    const address = normalizeIpAddress(
      request.ip ?? request.socket.remoteAddress ?? "unknown",
    );
    const ipHash = createHash("sha256").update(address).digest("hex");
    const rateLimit = await this.rateLimits.consume(
      `ip:${ipHash}`,
      this.limit,
      this.windowMs,
    );

    response.setHeader("X-RateLimit-Limit", rateLimit.limit);
    response.setHeader("X-RateLimit-Remaining", rateLimit.remaining);
    if (rateLimit.exceeded) {
      response.setHeader("Retry-After", rateLimit.retryAfterSeconds);
      throw new AppException(
        429,
        ErrorCode.RATE_LIMIT_EXCEEDED,
        "Too many requests. Please wait for the rate-limit window to reset.",
        [],
        rateLimit.retryAfterSeconds,
      );
    }
    return true;
  }
}

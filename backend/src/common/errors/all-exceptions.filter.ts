// src/common/errors/all-exceptions.filter.ts
import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from "@nestjs/common";
import { Response } from "express";
import { AppException } from "./app.exception.js";
import { ErrorCode } from "./error-codes.js";
import { ErrorResponse } from "./error-response.js";

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const body = this.toResponse(exception);

    if (
      exception instanceof AppException &&
      exception.retryAfterSeconds !== undefined
    ) {
      res.setHeader("Retry-After", exception.retryAfterSeconds);
    }

    if (body.statusCode >= 500) {
      this.logger.error(
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    // Chrome prints every 4xx response as a console error. Our web app asks for
    // 200 instead and reads the real status from a header. Other clients
    // (public API, Swagger, scripts) still get the normal HTTP status.
    const fromWebApp = res.req.get("x-bookit-client") === "web";
    if (fromWebApp && body.statusCode < 500) {
      res.setHeader("X-BookIt-Status", body.statusCode);
      res.status(200).json(body);
      return;
    }

    res.status(body.statusCode).json(body);
  }

  private toResponse(exception: unknown): ErrorResponse {
    if (exception instanceof AppException) {
      return {
        statusCode: exception.getStatus(),
        code: exception.code,
        message: exception.message,
        details: exception.details,
      };
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      return {
        statusCode: status,
        code: this.codeFromStatus(status),
        message: exception.message,
        details: [],
      };
    }

    return {
      statusCode: 500,
      code: ErrorCode.INTERNAL_SERVER_ERROR,
      message: "Internal server error",
      details: [],
    };
  }

  private codeFromStatus(status: number): ErrorCode {
    switch (status) {
      case 400:
        return ErrorCode.VALIDATION_ERROR;
      case 401:
        return ErrorCode.UNAUTHENTICATED;
      case 403:
        return ErrorCode.FORBIDDEN;
      case 404:
        return ErrorCode.NOT_FOUND;
      case 409:
        return ErrorCode.CONFLICT;
      default:
        return ErrorCode.INTERNAL_SERVER_ERROR;
    }
  }
}

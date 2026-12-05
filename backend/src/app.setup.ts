import { INestApplication, ValidationPipe } from "@nestjs/common";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppException } from "./common/errors/app.exception.js";
import { AllExceptionsFilter } from "./common/errors/all-exceptions.filter.js";
import { ErrorCode } from "./common/errors/error-codes.js";
import { toValidationDetails } from "./common/errors/validation-errors.js";
import { randomUUID } from "node:crypto";
import { withAuditRequestId } from "./common/audit-context.js";
import type { Request } from "express";
import { observeHttp } from "./monitoring/metrics.js";

export function configureApp(app: INestApplication): void {
  const trustProxyHops = Number.parseInt(
    process.env.TRUST_PROXY_HOPS ?? "0",
    10,
  );
  if (Number.isInteger(trustProxyHops) && trustProxyHops > 0) {
    app.getHttpAdapter().getInstance().set("trust proxy", trustProxyHops);
  }

  const express = app.getHttpAdapter().getInstance();
  express.disable("x-powered-by");
  express.use(observeHttp);
  express.use(
    (
      request: import("express").Request,
      response: import("express").Response,
      next: () => void,
    ) => {
      const requestId = randomUUID();
      if (
        ["/auth", "/admin/api-keys", "/notifications"].some(
          (path) =>
            request.path === path || request.path.startsWith(path + "/"),
        )
      ) {
        response.setHeader("Cache-Control", "no-store");
      }
      response.setHeader("X-Request-Id", requestId);
      response.setHeader("X-Content-Type-Options", "nosniff");
      response.setHeader("X-Frame-Options", "DENY");
      response.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
      response.setHeader(
        "Permissions-Policy",
        "camera=(), microphone=(), geolocation=()",
      );
      response.setHeader("Cross-Origin-Resource-Policy", "same-site");
      response.setHeader(
        "Content-Security-Policy",
        request.path.startsWith("/api/docs")
          ? "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
          : "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
      );
      if (process.env.NODE_ENV === "production") {
        response.setHeader(
          "Strict-Transport-Security",
          "max-age=31536000; includeSubDomains",
        );
      }

      const unsafe = !["GET", "HEAD", "OPTIONS"].includes(
        request.method.toUpperCase(),
      );
      const hasSession = request.headers.cookie
        ?.split(";")
        .some((part) => part.trim().startsWith("sid="));
      const browserAuth =
        request.path === "/auth/login" || request.path === "/auth/register";
      if (unsafe && (hasSession || browserAuth)) {
        const configuredOrigin =
          process.env.FRONTEND_ORIGIN ?? "http://localhost:5174";
        const source = request.get("origin") ?? request.get("referer");
        try {
          if (
            (!source && process.env.NODE_ENV === "production") ||
            (source &&
              new URL(source).origin !== new URL(configuredOrigin).origin)
          ) {
            response.status(403).json({
              statusCode: 403,
              code: "CSRF_ORIGIN_INVALID",
              message: "Request origin is not allowed",
              details: [],
            });
            return;
          }
        } catch {
          response.status(403).json({
            statusCode: 403,
            code: "CSRF_ORIGIN_INVALID",
            message: "Request origin is not allowed",
            details: [],
          });
          return;
        }
      }
      withAuditRequestId(next, requestId);
    },
  );

  app.enableCors({
    origin: process.env.FRONTEND_ORIGIN ?? "http://localhost:5174",
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors) =>
        new AppException(
          400,
          ErrorCode.VALIDATION_ERROR,
          "Validation failed",
          toValidationDetails(errors),
        ),
    }),
  );

  app.useGlobalFilters(new AllExceptionsFilter());

  const document = SwaggerModule.createDocument(app, createSwaggerConfig());
  SwaggerModule.setup("api/docs", app, document, {
    patchDocumentOnRequest: (request, _response, document) => {
      const behindProxy = (request as Request).headers["x-forwarded-host"];
      const url = process.env.SWAGGER_SERVER_URL ?? (behindProxy ? "/campus-api" : "/");
      return { ...document, servers: [{ url }] };
    },
  });
}

export function createSwaggerConfig() {
  return new DocumentBuilder()
    .setTitle("BookIt Campus API")
    .setDescription(
      "BookIt backend API. Public API clients authenticate with scoped Bearer API keys.",
    )
    .setVersion("1.0")
    .addServer(process.env.SWAGGER_SERVER_URL ?? "/campus-api")
    .addCookieAuth("sid")
    .addBearerAuth()
    .build();
}

import { INestApplication, ValidationPipe } from "@nestjs/common";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppException } from "./common/errors/app.exception.js";
import { AllExceptionsFilter } from "./common/errors/all-exceptions.filter.js";
import { ErrorCode } from "./common/errors/error-codes.js";
import { toValidationDetails } from "./common/errors/validation-errors.js";

export function configureApp(app: INestApplication): void {
  const trustProxyHops = Number.parseInt(process.env.TRUST_PROXY_HOPS ?? '0', 10);
  if (Number.isInteger(trustProxyHops) && trustProxyHops > 0) {
    app.getHttpAdapter().getInstance().set('trust proxy', trustProxyHops);
  }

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
  SwaggerModule.setup("api/docs", app, document);
}

export function createSwaggerConfig() {
  return new DocumentBuilder()
    .setTitle("BookIt Campus API")
    .setDescription(
      "BookIt backend API. Public API clients authenticate with scoped Bearer API keys.",
    )
    .setVersion("1.0")
    .addServer(
      process.env.SWAGGER_SERVER_URL ??
        (process.env.NODE_ENV === 'production' ? '/campus-api' : '/'),
    )
    .addCookieAuth("sid")
    .addBearerAuth()
    .build();
}

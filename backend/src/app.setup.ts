import { INestApplication, ValidationPipe } from "@nestjs/common";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppException } from "./common/errors/app.exception.js";
import { AllExceptionsFilter } from "./common/errors/all-exceptions.filter.js";
import { ErrorCode } from "./common/errors/error-codes.js";
import { toValidationDetails } from "./common/errors/validation-errors.js";

export function configureApp(app: INestApplication): void {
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

  const config = new DocumentBuilder()
    .setTitle("BookIt Campus API")
    .setDescription(
      "BookIt backend API. Public API clients authenticate with scoped Bearer API keys.",
    )
    .setVersion("1.0")
    .addCookieAuth("sid")
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup("api/docs", app, document);
}

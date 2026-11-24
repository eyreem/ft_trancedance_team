import { NestFactory } from "@nestjs/core";
import {
  ExpressAdapter,
  type NestExpressApplication,
} from "@nestjs/platform-express";
import { AppModule } from "./app.module.js";
import { configureApp } from "./app.setup.js";
import { AdminBootstrapService } from "./auth/admin-bootstrap.service.js";
import { DemoAnalyticsSeedService } from "./analytics/demo-analytics-seed.service.js";

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule,
    new ExpressAdapter(),
  );
  try {
    await app.get(AdminBootstrapService).createFirstAdminFromEnvironment();
    await app.get(DemoAnalyticsSeedService).seedForDevelopment();
  } catch (error) {
    await app.close();
    throw error;
  }
  configureApp(app);
  app.enableShutdownHooks();

  await app.listen(process.env.PORT ?? 3000);
}

await bootstrap();

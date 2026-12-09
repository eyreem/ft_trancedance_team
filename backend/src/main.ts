import { NestFactory } from "@nestjs/core";
import {
  ExpressAdapter,
  type NestExpressApplication,
} from "@nestjs/platform-express";
import { AppModule } from "./app.module.js";
import { configureApp } from "./app.setup.js";
import { startMetricsListener } from "./monitoring/metrics.js";
import { AdminBootstrapService } from "./auth/admin-bootstrap.service.js";

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule,
    new ExpressAdapter(),
  );
  try {
    await app.get(AdminBootstrapService).createFirstAdminFromEnvironment();
  } catch (error) {
    await app.close();
    throw error;
  }
  configureApp(app);
  app.enableShutdownHooks();

  await app.listen(process.env.PORT ?? 3000);
  if (process.env.METRICS_PORT) {
    try {
      await startMetricsListener(app, process.env.METRICS_PORT);
    } catch (error) {
      await app.close();
      throw error;
    }
  }
}

await bootstrap();

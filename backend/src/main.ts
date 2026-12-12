import { NestFactory } from "@nestjs/core";
import {
  ExpressAdapter,
  type NestExpressApplication,
} from "@nestjs/platform-express";
import { AppModule } from "./app.module.js";
import { configureApp } from "./app.setup.js";
import { startMetricsListener } from "./monitoring/prometheus-metrics.js";
import { InitialAdminService } from "./auth/initial-admin.service.js";

async function startApplication() {
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule,
    new ExpressAdapter(),
  );
  try {
    await app.get(InitialAdminService).createInitialAdminFromEnvironment();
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

await startApplication();

import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { ExpressAdapter } from "@nestjs/platform-express";
import { RealtimeModule } from "../dist/realtime/realtime.module.js";
import { checkSockets } from "./socket-check.mjs";

let app;
try {
  // A local-only, temporary server. No AppModule, account, or database required.
  app = await NestFactory.create(RealtimeModule, new ExpressAdapter(), {
    logger: false,
  });
  await app.listen(0, "127.0.0.1");
  await checkSockets(await app.getUrl());
} catch (error) {
  console.error("FAIL:", error.message);
  process.exitCode = 1;
} finally {
  await app?.close();
}

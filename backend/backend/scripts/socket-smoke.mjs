import "reflect-metadata";
import { Test } from "@nestjs/testing";
import { AuthService } from "../dist/auth/auth.service.js";
import { PrismaService } from "../dist/prisma.service.js";
import { ExpressAdapter } from "@nestjs/platform-express";
import { RealtimeModule } from "../dist/realtime/realtime.module.js";
import { checkSockets } from "./socket-check.mjs";

let app;
try {
  // A local-only, temporary server. No AppModule, account, or database required.
  const module = await Test.createTestingModule({ imports: [RealtimeModule] })
    .overrideProvider(PrismaService)
    .useValue({})
    .overrideProvider(AuthService)
    .useValue({
      getUserBySessionToken: async () => ({
        role: "STUDENT",
        status: "APPROVED",
      }),
    })
    .compile();
  app = module.createNestApplication(new ExpressAdapter(), { logger: false });
  process.env.SOCKET_COOKIE = "sid=smoke";
  await app.listen(0, "127.0.0.1");
  await checkSockets(await app.getUrl());
} catch (error) {
  console.error("FAIL:", error.message);
  process.exitCode = 1;
} finally {
  await app?.close();
}

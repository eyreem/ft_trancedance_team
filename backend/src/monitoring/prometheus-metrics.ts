import { createServer } from "node:http";
import type { INestApplication } from "@nestjs/common";
import type { RequestHandler } from "express";
import { Histogram, Registry } from "prom-client";

const registry = new Registry();
const duration = new Histogram({
  name: "bookit_http_request_duration_seconds",
  help: "Time to complete an HTTP response",
  registers: [registry],
});

export const observeHttp: RequestHandler = (request, response, next) => {
  if (request.path === "/health" || request.path.startsWith("/health/") || request.path === "/ready") {
    next();
    return;
  }
  const start = process.hrtime.bigint();
  response.once("finish", () => {
    duration.observe(Number(process.hrtime.bigint() - start) / 1e9);
  });
  next();
};

export async function startMetricsListener(app: INestApplication, port: string) {
  const server = createServer((request, response) => {
    if (request.method !== "GET" || request.url !== "/metrics") {
      response.writeHead(404).end();
      return;
    }
    void registry.metrics().then(
      (body) => response.writeHead(200, { "Content-Type": registry.contentType }).end(body),
      () => response.writeHead(500).end(),
    );
  });
  app.getHttpServer().once("close", () => server.close());
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(Number(port), "0.0.0.0", () => {
      server.removeListener("error", reject);
      resolve();
    });
  });
}

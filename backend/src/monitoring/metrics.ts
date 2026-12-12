import { createServer } from "node:http";
import type { INestApplication } from "@nestjs/common";
import type { RequestHandler } from "express";
import { collectDefaultMetrics, Counter, Gauge, Histogram, Registry } from "prom-client";

const registry = new Registry();
collectDefaultMetrics({ register: registry });

const requests = new Counter({
  name: "bookit_http_requests_total",
  help: "Completed HTTP responses",
  labelNames: ["method", "route", "status_code"],
  registers: [registry],
});
const duration = new Histogram({
  name: "bookit_http_request_duration_seconds",
  help: "Time to complete an HTTP response",
  labelNames: ["method", "route", "status_code"],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10],
  registers: [registry],
});
export const reservations = new Counter({
  name: "bookit_reservations_created_total",
  help: "Reservation requests successfully committed to PostgreSQL",
  registers: [registry],
});
export const webSockets = new Gauge({
  name: "bookit_websocket_connections",
  help: "Authenticated Socket.IO sessions using the WebSocket transport",
  registers: [registry],
});

const methods = new Set(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]);
export const observeHttp: RequestHandler = (request, response, next) => {
  const start = process.hrtime.bigint();
  response.once("finish", () => {
    const route: unknown = request.route?.path;
    const labels = {
      method: methods.has(request.method) ? request.method : "OTHER",
      route: typeof route === "string" ? route : "unmatched",
      // The web app gets errors as 200 (see all-exceptions.filter); count the real status.
      status_code: String(response.getHeader("X-BookIt-Status") ?? response.statusCode),
    };
    requests.inc(labels);
    duration.observe(labels, Number(process.hrtime.bigint() - start) / 1e9);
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

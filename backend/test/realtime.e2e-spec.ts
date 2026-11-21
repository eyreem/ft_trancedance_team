import { AuthService } from "../src/auth/auth.service.js";
import { PrismaService } from "../src/prisma.service.js";
import type { INestApplication } from "@nestjs/common";
import { ExpressAdapter } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import { execFile } from "node:child_process";
import type { AddressInfo } from "node:net";
import { promisify } from "node:util";
import { io, type Socket as ClientSocket } from "socket.io-client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RealtimeGateway } from "../src/realtime/realtime.gateway.js";
import { RealtimeModule } from "../src/realtime/realtime.module.js";

const runFile = promisify(execFile);

// Every test owns a real Nest server and real Socket.IO clients, with no DB.
describe("M5 Socket.IO lifecycle", () => {
  let app: INestApplication;
  let gateway: RealtimeGateway;
  let serverUrl: string;
  let closed: boolean;
  const clients: ClientSocket[] = [];

  function createClient(
    options: {
      namespace?: string;
      polling?: boolean;
      reconnect?: boolean;
    } = {},
  ) {
    const client = io(`${serverUrl}${options.namespace ?? ""}`, {
      extraHeaders: { Cookie: "sid=test" },
      autoConnect: false,
      forceNew: true,
      transports: [options.polling ? "polling" : "websocket"],
      reconnection: options.reconnect ?? false,
      reconnectionAttempts: 3,
      reconnectionDelay: 30,
      randomizationFactor: 0,
      timeout: 1000,
    });
    clients.push(client);
    return client;
  }

  function nextConnect(client: ClientSocket): Promise<void> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => finish(new Error("Connection timed out")),
        4000,
      );
      function finish(error?: Error) {
        clearTimeout(timer);
        client.off("connect", connected);
        client.off("connect_error", finish);
        if (error) reject(error);
        else resolve();
      }
      function connected() {
        finish();
      }
      client.once("connect", connected);
      client.once("connect_error", finish);
    });
  }

  async function connect(client: ClientSocket) {
    const connected = nextConnect(client);
    client.connect();
    await connected;
  }

  function nextDisconnect(client: ClientSocket): Promise<string> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        client.off("disconnect", disconnected);
        reject(new Error("Disconnect timed out"));
      }, 4000);
      function disconnected(reason: string) {
        clearTimeout(timer);
        resolve(reason);
      }
      client.once("disconnect", disconnected);
    });
  }

  async function expectConnections(count: number) {
    await vi.waitFor(
      () => expect(gateway.server.sockets.sockets.size).toBe(count),
      { timeout: 3000 },
    );
  }

  beforeEach(async () => {
    closed = false;
    const moduleRef = await Test.createTestingModule({
      imports: [RealtimeModule],
    })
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
    app = moduleRef.createNestApplication(new ExpressAdapter(), {
      logger: false,
    });
    await app.listen(0, "127.0.0.1");
    gateway = app.get(RealtimeGateway);
    serverUrl = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
  });

  afterEach(async () => {
    for (const client of clients) {
      client.disconnect();
      client.removeAllListeners();
      client.io.removeAllListeners();
    }
    clients.length = 0;
    if (!closed && app) {
      try {
        await expectConnections(0);
      } finally {
        await app.close();
      }
    }
  });

  it("uses the Express HTTP adapter", () => {
    expect(app.getHttpAdapter().getType()).toBe("express");
  });

  it("connects two independent clients", async () => {
    const alice = createClient();
    const bob = createClient();
    await Promise.all([connect(alice), connect(bob)]);
    expect(alice.id).toBeTruthy();
    expect(alice.id).not.toBe(bob.id);
    await expectConnections(2);
  });

  it("disconnects one client without kicking the other", async () => {
    const alice = createClient();
    const bob = createClient();
    await Promise.all([connect(alice), connect(bob)]);
    alice.disconnect();
    await expectConnections(1);
    expect(bob.connected).toBe(true);
  });

  it("rejects a namespace that does not exist", async () => {
    const invalid = createClient({ namespace: "/missing-namespace" });
    await expect(connect(invalid)).rejects.toThrow(/invalid namespace/i);
    expect(invalid.connected).toBe(false);
    await expectConnections(0);
  });

  it("supports HTTP polling when WebSocket transport is unavailable", async () => {
    const client = createClient({ polling: true });
    await connect(client);
    expect(client.io.engine.transport.name).toBe("polling");
    await expectConnections(1);
  });

  it("allows explicit reconnect after a deliberate disconnect", async () => {
    const client = createClient();
    await connect(client);
    const firstId = client.id;
    client.disconnect();
    await expectConnections(0);
    await connect(client);
    expect(client.id).not.toBe(firstId);
    await expectConnections(1);
  });

  it("automatically recovers a dropped transport without disturbing another client", async () => {
    const alice = createClient({ reconnect: true });
    const bob = createClient();
    await Promise.all([connect(alice), connect(bob)]);
    const firstId = alice.id;
    const recovered = nextConnect(alice);
    alice.io.engine.close();
    await recovered;
    expect(alice.id).not.toBe(firstId);
    expect(bob.connected).toBe(true);
    await expectConnections(2);
  });

  it("does not automatically reconnect after server-requested disconnection", async () => {
    const client = createClient({ reconnect: true });
    await connect(client);
    const disconnected = nextDisconnect(client);
    gateway.server.sockets.sockets.get(client.id!)!.disconnect(true);
    expect(await disconnected).toBe("io server disconnect");
    expect(client.active).toBe(false);
    await expectConnections(0);
  });

  it("cleans up a burst of twenty concurrent clients", async () => {
    const burst = Array.from({ length: 20 }, () => createClient());
    await Promise.all(burst.map(connect));
    await expectConnections(20);
    for (const client of burst) client.disconnect();
    await expectConnections(0);
  });

  it("does not retain sockets across repeated connect/disconnect cycles", async () => {
    const client = createClient();
    for (let cycle = 0; cycle < 5; cycle++) {
      await connect(client);
      await expectConnections(1);
      client.disconnect();
      await expectConnections(0);
    }
  });

  it("rejects messages above 16 KiB without taking down other connections", async () => {
    const oversized = createClient();
    const healthy = createClient();
    await Promise.all([connect(oversized), connect(healthy)]);
    const disconnected = nextDisconnect(oversized);
    oversized.emit("probe", "x".repeat(17 * 1024));
    await disconnected;
    expect(healthy.connected).toBe(true);
    await expectConnections(1);
  });

  it("closes connected clients when the Nest application shuts down", async () => {
    const client = createClient();
    await connect(client);
    const disconnected = nextDisconnect(client);
    await app.close();
    closed = true;
    await disconnected;
    expect(client.connected).toBe(false);
  });

  it("runs the two-client CLI and cleans up its connections", async () => {
    const result = await runFile(
      process.execPath,
      ["scripts/two-clients-demo.mjs"],
      {
        env: {
          ...process.env,
          SOCKET_COOKIE: "sid=test",
          SOCKET_URL: serverUrl,
        },
        timeout: 10000,
      },
    );
    expect(result.stdout.match(/PASS:/g)).toHaveLength(3);
    expect(result.stdout).toContain("automatically reconnected");
    await expectConnections(0);
  });

  it("returns a nonzero CLI exit code for an invalid URL", async () => {
    await expect(
      runFile(process.execPath, ["scripts/two-clients-demo.mjs"], {
        env: { ...process.env, SOCKET_URL: "file:///tmp/invalid-socket" },
        timeout: 10000,
      }),
    ).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringContaining("FAIL:"),
    });
  });

  it("fails within a bounded time when the server is unavailable", async () => {
    await app.close();
    closed = true;
    await expect(
      runFile(process.execPath, ["scripts/two-clients-demo.mjs"], {
        env: {
          ...process.env,
          SOCKET_COOKIE: "sid=test",
          SOCKET_URL: serverUrl,
        },
        timeout: 10000,
      }),
    ).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringContaining("Timed out"),
    });
  });
});

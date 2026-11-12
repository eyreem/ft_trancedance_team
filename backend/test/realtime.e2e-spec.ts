import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { AddressInfo } from 'node:net';
import { io, type Socket as ClientSocket } from 'socket.io-client';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { RealtimeGateway } from '../src/realtime/realtime.gateway.js';

describe('M5 Socket.IO connections (e2e)', () => {
  let app: INestApplication;
  let gateway: RealtimeGateway;
  let serverUrl: string;
  const clients: ClientSocket[] = [];

  function createClient(namespace = ''): ClientSocket {
    const client = io(`${serverUrl}${namespace}`, {
      autoConnect: false,
      transports: ['websocket'],
      reconnection: false,
      timeout: 3000,
    });
    clients.push(client);
    return client;
  }

  function connect(client: ClientSocket): Promise<void> {
    return new Promise((resolve, reject) => {
      client.once('connect', () => resolve());
      client.once('connect_error', (error) => reject(error));
      client.connect();
    });
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.listen(0, '127.0.0.1'); // OS chooses a free port.
    gateway = app.get(RealtimeGateway);
    const address = app.getHttpServer().address() as AddressInfo;
    serverUrl = `http://127.0.0.1:${address.port}`;
  }, 15000);

  afterEach(async () => {
    for (const client of clients) client.disconnect();
    clients.length = 0;
    if (gateway?.server) {
      await vi.waitFor(
        () => expect(gateway.server.sockets.sockets.size).toBe(0),
        { timeout: 3000 },
      );
    }
  });

  afterAll(async () => {
    await app?.close();
  });

  it('connects two different clients to the same server', async () => {
    const alice = createClient();
    const bob = createClient();

    await Promise.all([connect(alice), connect(bob)]);

    expect(alice.connected).toBe(true);
    expect(bob.connected).toBe(true);
    expect(alice.id).toBeDefined();
    expect(alice.id).not.toBe(bob.id);
    expect(gateway.server.sockets.sockets.size).toBe(2);
  });

  it('disconnects one client without kicking the other', async () => {
    const alice = createClient();
    const bob = createClient();
    await Promise.all([connect(alice), connect(bob)]);

    alice.disconnect();

    await vi.waitFor(
      () => expect(gateway.server.sockets.sockets.size).toBe(1),
      { timeout: 3000 },
    );
    expect(alice.connected).toBe(false);
    expect(bob.connected).toBe(true);
  });

  it('rejects a client connecting to a namespace that does not exist', async () => {
    const invalid = createClient('/missing-namespace');
    const connectionError = new Promise<Error>((resolve, reject) => {
      invalid.once('connect_error', resolve);
      invalid.once('connect', () => reject(new Error('Unexpected connection')));
    });

    invalid.connect();
    const error = await connectionError;

    expect(error.message).toMatch(/invalid namespace/i);
    expect(invalid.connected).toBe(false);
    expect(gateway.server.sockets.sockets.size).toBe(0);
  });
});

import { io } from "socket.io-client";

export function waitForEvent(emitter, event, timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      emitter.off(event, onEvent);
      reject(new Error(`Timed out waiting for ${event}`));
    }, timeoutMs);
    function onEvent(...args) {
      clearTimeout(timer);
      resolve(args);
    }
    emitter.once(event, onEvent);
  });
}

export async function checkSockets(url, log = console.log) {
  const parsed = new URL(url);
  if (
    !["http:", "https:"].includes(parsed.protocol) ||
    parsed.username ||
    parsed.password
  ) {
    throw new Error(
      "SOCKET_URL must be an HTTP(S) URL without embedded credentials",
    );
  }
  const clients = ["A", "B"].map((name) => {
    const socket = io(url, {
      extraHeaders: process.env.SOCKET_COOKIE ? { Cookie: process.env.SOCKET_COOKIE } : {},
      autoConnect: false,
      forceNew: true,
      transports: ["websocket"],
      reconnectionAttempts: 3,
      reconnectionDelay: 100,
      reconnectionDelayMax: 300,
      randomizationFactor: 0,
      timeout: 1000,
    });
    socket.on("connect", () => log(`Client ${name}: connected`));
    socket.on("disconnect", (reason) =>
      log(`Client ${name}: disconnected (${reason})`),
    );
    return socket;
  });

  try {
    await Promise.all(
      clients.map(async (socket) => {
        const connected = waitForEvent(socket, "connect");
        socket.connect();
        await connected;
      }),
    );
    const [alice, bob] = clients;
    if (!alice.id || alice.id === bob.id)
      throw new Error("Clients must have distinct connections");
    log("PASS: two independent clients connected");

    const firstId = alice.id;
    const reconnected = waitForEvent(alice, "connect");
    // Close only this client's transport to reproduce a dropped connection.
    alice.io.engine.close();
    await reconnected;
    if (alice.id === firstId || !bob.connected)
      throw new Error("Connection recovery failed");
    log("PASS: client A automatically reconnected; client B stayed connected");

    alice.disconnect();
    if (!bob.connected) throw new Error("Client B disconnected unexpectedly");
    bob.disconnect();
    log("PASS: both clients disconnected cleanly");
  } finally {
    for (const socket of clients) {
      socket.disconnect();
      socket.removeAllListeners();
      socket.io.removeAllListeners();
    }
  }
}

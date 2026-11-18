import { checkSockets } from "./socket-check.mjs";

try {
  await checkSockets(process.env.SOCKET_URL ?? "http://127.0.0.1:3000");
} catch (error) {
  console.error("FAIL:", error.message);
  process.exitCode = 1;
}

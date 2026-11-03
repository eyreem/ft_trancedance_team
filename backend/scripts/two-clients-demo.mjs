import { io } from 'socket.io-client';

const url = process.env.SOCKET_URL ?? 'http://127.0.0.1:3000';
const clients = [];

function connect(name) {
  return new Promise((resolve, reject) => {
    const socket = io(url, {
      autoConnect: false,
      transports: ['websocket'],
      reconnection: false,
      timeout: 3000,
    });
    clients.push(socket);

    socket.once('connect', () => {
      console.log(`${name}: connected (${socket.id})`);
      resolve(socket);
    });
    socket.once('connect_error', (error) => {
      reject(new Error(`${name}: ${error.message}`));
    });
    socket.on('disconnect', () => {
      console.log(`${name}: disconnected`);
    });
    socket.connect();
  });
}

try {
  console.log(`Connecting two clients to ${url}`);
  const [clientA, clientB] = await Promise.all([
    connect('Client A'),
    connect('Client B'),
  ]);

  if (!clientA.connected || !clientB.connected || clientA.id === clientB.id) {
    throw new Error('Two independent clients failed to connect');
  }
  console.log('PASS: two independent clients connected');

  clientA.disconnect();
  if (!clientB.connected) {
    throw new Error('Client B disconnected unexpectedly');
  }
  console.log('PASS: client B remains connected after client A disconnects');

  clientB.disconnect();
  console.log('PASS: both clients disconnected cleanly');
} catch (error) {
  console.error('FAIL:', error.message);
  process.exitCode = 1;
} finally {
  for (const client of clients) client.disconnect();
}

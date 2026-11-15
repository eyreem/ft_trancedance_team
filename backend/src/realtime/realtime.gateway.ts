import { Logger } from "@nestjs/common";
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from "@nestjs/websockets";
import type { Server, Socket } from "socket.io";

/**
 * M5 foundation: accept and track Socket.IO connections.
 * Authentication, rooms and booking broadcasts are separate later tasks.
 */
// Files belong in the HTTP upload flow, not in realtime messages.
@WebSocketGateway({ maxHttpBufferSize: 16 * 1024, connectTimeout: 10_000 })
export class RealtimeGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(RealtimeGateway.name);

  @WebSocketServer()
  server!: Server;

  handleConnection(client: Socket): void {
    this.logger.debug(`Connected: ${client.id}`);
  }

  handleDisconnect(client: Socket): void {
    this.logger.debug(`Disconnected: ${client.id}`);
  }
}

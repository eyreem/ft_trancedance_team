import { Logger } from '@nestjs/common';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';

/**
 * M5 foundation: accept and track Socket.IO connections.
 * Authentication, rooms and booking broadcasts are separate later tasks.
 */
@WebSocketGateway()
export class RealtimeGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(RealtimeGateway.name);

  @WebSocketServer()
  server!: Server;

  handleConnection(client: Socket): void {
    this.logger.log(`Connected: ${client.id}`);
  }

  handleDisconnect(client: Socket): void {
    this.logger.log(`Disconnected: ${client.id}`);
  }
}

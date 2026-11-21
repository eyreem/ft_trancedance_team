import { OnModuleDestroy } from "@nestjs/common";
import {
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from "@nestjs/websockets";
import type { Server, Socket } from "socket.io";
import { PrismaService } from "../prisma.service.js";
import type { Subscription } from "rxjs";
import { AuthService } from "../auth/auth.service.js";
import { readSessionToken } from "../auth/session.guard.js";
import { CampusChanges } from "../bookings/campus-changes.js";

const origin = process.env.FRONTEND_ORIGIN ?? "http://localhost:5174";

@WebSocketGateway({
  cors: { origin, credentials: true },
  maxHttpBufferSize: 16 * 1024,
  connectTimeout: 10_000,
})
export class RealtimeGateway
  implements OnGatewayInit, OnGatewayConnection, OnModuleDestroy
{
  @WebSocketServer() server!: Server;
  private subscription?: Subscription;

  constructor(
    private readonly db: PrismaService,
    private readonly auth: AuthService,
    private readonly changes: CampusChanges,
  ) {}

  afterInit(server: Server) {
    server.use(async (socket, next) => {
      try {
        if (
          socket.handshake.headers.origin &&
          socket.handshake.headers.origin !== origin
        ) {
          return next(new Error("ORIGIN_DENIED"));
        }
        const user = await this.session(socket);
        socket.data.role = user.role;
        next();
      } catch {
        next(new Error("UNAUTHENTICATED"));
      }
    });
    this.subscription = this.changes.changes.subscribe((change) => {
      const groups = server.sockets.adapter.rooms;
      const recipients = new Set([
        ...(groups.get("room:" + change.roomId) ?? []),
        ...(groups.get("ADMIN") ?? []),
      ]);
      for (const id of recipients) {
        const socket = server.sockets.sockets.get(id);
        if (socket) void this.notify(socket, change);
      }
    });
  }

  handleConnection(socket: Socket) {
    void socket.join(socket.data.role);
    socket.emit("campus.sync");
  }

  @SubscribeMessage("room.watch")
  async watch(socket: Socket, roomId: unknown) {
    if (typeof roomId !== "string" || roomId.length > 64) return { ok: false };
    try {
      const user = await this.session(socket);
      const room = await this.db.room.findFirst({
        where: { id: roomId, active: user.role === "ADMIN" ? undefined : true },
        select: { id: true },
      });
      if (!room || !socket.connected) return { ok: false };
      for (const group of socket.rooms) {
        if (group.startsWith("room:")) await socket.leave(group);
      }
      await socket.join("room:" + room.id);
      return { ok: true };
    } catch {
      return { ok: false };
    }
  }

  private async session(socket: Socket) {
    const token = readSessionToken(socket.request);
    if (!token) throw new Error("Missing session");
    const user = await this.auth.getUserBySessionToken(token);
    if (user.status !== "APPROVED") throw new Error("Inactive account");
    return user;
  }

  private async notify(
    socket: Socket,
    change: Parameters<CampusChanges["publish"]>[0],
  ) {
    try {
      const user = await this.session(socket);
      if (user.role !== socket.data.role) return socket.disconnect(true);
      if (socket.rooms.has("room:" + change.roomId))
        socket.emit("availability.changed");
      if (user.role === "ADMIN") socket.emit("admin.changed", change);
    } catch {
      socket.disconnect(true);
    }
  }

  onModuleDestroy() {
    this.subscription?.unsubscribe();
  }
}

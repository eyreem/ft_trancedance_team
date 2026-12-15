import { roomAndBookingManagers } from "../auth/authorization-permissions.js";
import { OnModuleDestroy } from "@nestjs/common";
import type { IncomingMessage, ServerResponse } from "node:http";
import {
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from "@nestjs/websockets";
import type { Server, Socket } from "socket.io";
import type { Subscription } from "rxjs";
import { PrismaService } from "../prisma.service.js";
import { AuthService } from "../auth/auth.service.js";
import { readSessionToken } from "../auth/session-cookie.js";
import { CampusChanges, type CampusChange } from "../shared/events/campus-changes.js";

const origin = process.env.FRONTEND_ORIGIN ?? "https://localhost:4430";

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
    this.bindConnectionsToSession(server);
    server.use(async (socket, next) => {
      try {
        if (
          socket.handshake.headers.origin &&
          socket.handshake.headers.origin !== origin
        )
          return next(new Error("ORIGIN_DENIED"));
        const user = await this.session(socket);
        socket.data.role = user.role;
        socket.data.userId = user.id;
        next();
      } catch {
        next(new Error("UNAUTHENTICATED"));
      }
    });
    this.subscription = this.changes.changes.subscribe((change) => {
      const groups = server.sockets.adapter.rooms;
      const recipients = new Set<string>();
      if ("roomId" in change) {
        for (const id of groups.get(`room:${change.roomId}`) ?? [])
          recipients.add(id);
      }
      if ("userId" in change && change.userId) {
        for (const id of groups.get(`user:${change.userId}`) ?? [])
          recipients.add(id);
      }
      if (change.kind !== "notifications.changed") {
        const roles = "roomId" in change ? roomAndBookingManagers : ["ADMIN"];
        for (const role of roles)
          for (const id of groups.get(role) ?? []) recipients.add(id);
      }
      if (change.kind === "room.changed") {
        for (const id of groups.get("STUDENT") ?? []) recipients.add(id);
      }
      for (const id of recipients) {
        const socket = server.sockets.sockets.get(id);
        if (socket) void this.notify(socket, change);
      }
    });
  }

  private bindConnectionsToSession(server: Server) {
    const tokens = new Map<string, string | undefined>();
    server.engine.on("connection", (connection) => {
      tokens.set(connection.id, readSessionToken(connection.request));
      connection.once("close", () => tokens.delete(connection.id));
    });
    server.engine.use(
      (
        request: IncomingMessage & { _query: Record<string, string> },
        _response: ServerResponse,
        next: (error?: Error) => void,
      ) => {
        const id = request._query.sid;
        const denied =
          tokens.has(id) && tokens.get(id) !== readSessionToken(request);
        next(denied ? new Error("SESSION_MISMATCH") : undefined);
      },
    );
  }

  async handleConnection(socket: Socket) {
    await socket.join([socket.data.role, `user:${socket.data.userId}`]);
    socket.emit("campus.sync");
  }

  @SubscribeMessage("room.watch")
  async watch(socket: Socket, roomId: unknown) {
    if (typeof roomId !== "string" || roomId.length > 64) return { ok: false };
    try {
      const user = await this.session(socket);
      const room = await this.db.room.findFirst({
        where: {
          id: roomId,
          deletedAt: null,
          active: roomAndBookingManagers.includes(user.role) ? undefined : true,
        },
        select: { id: true },
      });
      if (!room || !socket.connected) return { ok: false };
      for (const group of socket.rooms)
        if (group.startsWith("room:")) await socket.leave(group);
      await socket.join(`room:${room.id}`);
      return { ok: true };
    } catch {
      return { ok: false };
    }
  }

  private async session(socket: Socket) {
    const token = readSessionToken(socket.request);
    if (!token) throw new Error("Missing session");
    const user = await this.auth.getUserBySessionToken(token, false);
    if (user.status !== "APPROVED") throw new Error("Inactive account");
    return user;
  }

  private async notify(socket: Socket, change: CampusChange) {
    if (
      change.kind === "account.changed" &&
      socket.data.userId === change.userId
    ) {
      socket.emit("account.changed");
      socket.disconnect(true);
      return;
    }
    try {
      const user = await this.session(socket);
      if (user.role !== socket.data.role || user.id !== socket.data.userId)
        return socket.disconnect(true);
      if (change.kind === "room.changed" && user.role === "STUDENT")
        socket.emit("rooms.changed");
      if ("roomId" in change && socket.rooms.has(`room:${change.roomId}`))
        socket.emit("availability.changed");
      if (change.kind === "notifications.changed") {
        if (user.id === change.userId) socket.emit("notifications.changed");
        return;
      }
      if (
        (change.kind === "booking.created" ||
          change.kind === "booking.cancelled") &&
        change.userId === user.id
      ) {
        socket.emit("booking.changed", {
          bookingId: change.bookingId,
          roomId: change.roomId,
        });
      }
      if (
        user.role === "ADMIN" ||
        (user.role === "MODERATOR" && "roomId" in change)
      )
        socket.emit("admin.changed", change);
    } catch {
      socket.disconnect(true);
    }
  }

  onModuleDestroy() {
    this.subscription?.unsubscribe();
  }
}

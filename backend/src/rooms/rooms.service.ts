import { Injectable } from "@nestjs/common";
import { Prisma, type Room, type UserRole } from "@prisma/client";
import { CampusChanges } from "../bookings/campus-changes.js";
import { Clock } from "../bookings/clock.service.js";
import { maximumOccupancy } from "../bookings/booking-policy.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import { PrismaService } from "../prisma.service.js";
import { AppException } from "../common/errors/app.exception.js";
import { ErrorCode } from "../common/errors/error-codes.js";
import { recordAudit } from "../common/audit-log.js";
import { assertRoomEquipment, equipmentComplete, normalizeEquipment } from "./room-equipment.js";
import type { CreateRoomDto, UpdateRoomDto } from "./room-input.dto.js";
import type { RoomQueryDto } from "./room-query.dto.js";

export type RoomMutation = {
  room: Room;
  cancelled: { id: string; roomId: string; userId: string | null }[];
  recipients: string[];
};

export const roomPhoto = {
  where: { type: { in: ["image/jpeg", "image/png"] } },
  orderBy: [{ createdAt: "desc" as const }, { id: "asc" as const }],
  take: 1,
  select: { id: true },
};

@Injectable()
export class RoomsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: CampusChanges,
    private readonly notifications: NotificationsService,
    private readonly clock: Clock,
  ) {}

  async listPublic() {
    const rooms = await this.list("STUDENT");
    return { rooms: rooms.map((room) => this.publicRoom(room)) };
  }

  async getPublic(id: string) {
    return this.publicRoom(await this.findVisibleRoom(id, "STUDENT"));
  }

  async searchPublic(query: RoomQueryDto) {
    const result = await this.search(
      {
        q: query.search ?? query.q,
        page: query.page,
        pageSize: query.pageSize,
        type: query.type,
        minCapacity: query.minCapacity,
        location: query.location,
        equipment: query.equipment,
        sort: query.sort,
        order: query.order,
        active: true,
      },
      "STUDENT",
    );
    return {
      rooms: result.items.map((room) => this.publicRoom(room)),
      total: result.total,
      page: result.page,
      pageSize: result.pageSize,
    };
  }

  async list(role: UserRole) {
    const rooms = await this.prisma.room.findMany({
      where: role === "ADMIN" ? {} : { active: true },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      include: { files: roomPhoto },
    });
    return rooms.map((room) => this.withPhoto(room));
  }

  async findVisibleRoom(id: string, role: UserRole) {
    const room = await this.prisma.room.findUnique({
      where: { id },
      include: { files: roomPhoto },
    });
    if (!room || (!room.active && role !== "ADMIN"))
      throw new AppException(404, ErrorCode.NOT_FOUND, "Room not found");
    return this.withPhoto(room);
  }

  async create(dto: CreateRoomDto, actorId?: string) {
    const result = await this.prisma.$transaction((tx) =>
      this.createInTransaction(tx, dto, actorId),
    );
    this.publish(result);
    return result.room;
  }

  async update(id: string, dto: UpdateRoomDto, actorId?: string) {
    const result = await this.prisma.$transaction(
      (tx) => this.updateInTransaction(tx, id, dto, actorId),
      { maxWait: 10_000, timeout: 15_000 },
    );
    this.publish(result);
    return result.room;
  }

  async createInTransaction(
    tx: Prisma.TransactionClient,
    dto: CreateRoomDto,
    actorId?: string,
    id?: string,
  ): Promise<RoomMutation> {
    const equipment = normalizeEquipment(dto.equipment ?? []);
    assertRoomEquipment(equipment);
    const room = await tx.room.create({
      data: {
        id,
        name: dto.name,
        type: dto.type,
        capacity: dto.capacity,
        location: dto.location,
        active: dto.active,
        equipment,
      },
    });
    const recipients = await this.notifications.notifyAdmins(
      tx,
      "Room created",
      `${room.name} was added.`,
      {
        type: "room.created",
        targetType: "room",
        targetId: room.id,
        data: { roomName: room.name },
      },
      actorId,
    );
    await recordAudit(tx, {
      actorId,
      action: "room.created",
      targetType: "room",
      targetId: room.id,
      after: { ...room },
    });
    return { room, cancelled: [], recipients };
  }

  async updateInTransaction(
    tx: Prisma.TransactionClient,
    id: string,
    dto: UpdateRoomDto,
    actorId?: string,
  ): Promise<RoomMutation> {
    await tx.$queryRaw`SELECT "id" FROM "Room" WHERE "id" = ${id} FOR UPDATE`;
    const before = await tx.room.findUnique({ where: { id } });
    if (!before) throw new AppException(404, ErrorCode.NOT_FOUND, "Room not found");
    const active = dto.active ?? before.active;
    const equipment = normalizeEquipment(dto.equipment ?? before.equipment);
    if (active) assertRoomEquipment(equipment);
    const now = this.clock.now();
    if (before.type === "study" && dto.capacity !== undefined && dto.capacity < before.capacity) {
      const reservations = await tx.booking.findMany({
        where: { roomId: id, status: "confirmed", endsAt: { gt: now } },
        select: { startsAt: true, endsAt: true },
      });
      if (maximumOccupancy(reservations) > dto.capacity)
        throw new AppException(
          409,
          ErrorCode.ROOM_CAPACITY_CONFLICT,
          "Capacity cannot be lower than the number of confirmed students sharing a session",
        );
    }
    if (dto.type && dto.type !== before.type) {
      const pending = await tx.booking.findFirst({
        where: { roomId: id, status: { in: ["confirmed", "pending"] }, endsAt: { gt: now } },
        select: { id: true },
      });
      if (pending)
        throw new AppException(
          409,
          ErrorCode.ROOM_TYPE_CONFLICT,
          "The room type cannot change while it has running or future confirmed bookings",
        );
    }
    const cancelled =
      dto.active === false ? await this.cancelForDisabledRoom(tx, before, actorId, now) : [];
    const room = await tx.room.update({
      where: { id },
      data: {
        name: dto.name,
        type: dto.type,
        capacity: dto.capacity,
        location: dto.location,
        active: dto.active,
        equipment,
      },
    });
    const action = before.active && !active ? "disabled" : "updated";
    const recipients = await this.notifications.notifyAdmins(
      tx,
      `Room ${action}`,
      `${room.name} was ${action}.`,
      {
        type: `room.${action}`,
        targetType: "room",
        targetId: id,
        data: {
          roomName: room.name,
          active: room.active,
          cancelledCount: cancelled.length,
        },
      },
      actorId,
    );
    await recordAudit(tx, {
      actorId,
      action: `room.${action}`,
      targetType: "room",
      targetId: id,
      before: { ...before },
      after: { ...room, cancelledCount: cancelled.length },
    });
    return { room, cancelled, recipients };
  }

  private async cancelForDisabledRoom(
    tx: Prisma.TransactionClient,
    room: Room,
    actorId: string | undefined,
    now: Date,
  ) {
    const cancelled = await tx.$queryRaw<
      Array<{ id: string; roomId: string; userId: string | null }>
    >`
      SELECT "id", "roomId", "userId" FROM "Booking"
      WHERE "roomId" = ${room.id} AND "status" IN ('confirmed', 'pending') AND "startsAt" > ${now}
      ORDER BY "id" FOR UPDATE
    `;
    for (const booking of cancelled) {
      await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: "cancelled",
          cancelledAt: now,
          cancellationReason: "room.disabled",
          cancelledBy: actorId ?? null,
        },
      });
      if (booking.userId)
        await this.notifications.createInTransaction(
          tx,
          booking.userId,
          "Booking cancelled",
          `Your booking for ${room.name} was cancelled because the room was disabled.`,
          {
            type: "booking.cancelled",
            targetType: "booking",
            targetId: booking.id,
            data: { roomName: room.name, reason: "room.disabled" },
          },
        );
      await recordAudit(tx, {
        actorId,
        action: "booking.cancelled",
        targetType: "booking",
        targetId: booking.id,
        after: {
          roomId: room.id,
          status: "cancelled",
          reason: "room.disabled",
        },
      });
    }
    return cancelled;
  }

  publish(result: RoomMutation): void {
    this.notifications.publishFor([
      ...result.recipients,
      ...result.cancelled.flatMap((booking) => (booking.userId ? [booking.userId] : [])),
    ]);
    for (const booking of result.cancelled)
      this.events.publish({
        kind: "booking.cancelled",
        bookingId: booking.id,
        roomId: booking.roomId,
        userId: booking.userId,
      });
    this.events.publish({ kind: "room.changed", roomId: result.room.id });
  }

  async search(query: RoomQueryDto, role: UserRole) {
    if (role !== "ADMIN" && query.active === false)
      throw new AppException(
        403,
        ErrorCode.FORBIDDEN,
        "Only administrators can search closed rooms",
      );
    const where: Prisma.RoomWhereInput = {
      active: role === "ADMIN" ? query.active : true,
      type: query.type,
      capacity: { gte: query.minCapacity },
      location: query.location ? { contains: query.location, mode: "insensitive" } : undefined,
      equipment: query.equipment ? { hasEvery: normalizeEquipment(query.equipment) } : undefined,
      OR: query.q
        ? [
            { name: { contains: query.q, mode: "insensitive" } },
            { location: { contains: query.q, mode: "insensitive" } },
          ]
        : undefined,
    };
    const [items, total] = await this.prisma.$transaction(
      [
        this.prisma.room.findMany({
          where,
          orderBy: [{ [query.sort]: query.order }, { id: "asc" }],
          skip: (query.page - 1) * query.pageSize,
          take: query.pageSize,
          include: { files: roomPhoto },
        }),
        this.prisma.room.count({ where }),
      ],
      { isolationLevel: "RepeatableRead" },
    );
    return {
      items: items.map((room) => this.withPhoto(room)),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  withPhoto(room: Room & { files: { id: string }[] }) {
    const { files, ...details } = room;
    return { ...details, imageUrl: files[0] ? `/rooms/${room.id}/files/${files[0].id}` : null };
  }

  private publicRoom(room: Room) {
    return {
      ...room,
      available: room.active,
      equipmentComplete: equipmentComplete(room.equipment),
    };
  }
}

import { Injectable } from "@nestjs/common";
import { Prisma, type Room, type UserRole } from "@prisma/client";
import { CampusChanges } from "../bookings/campus-changes.js";
import { Clock } from "../bookings/clock.service.js";
import { hasStudyHours, withinRoomHours } from "../bookings/booking-time.js";
import { maximumOccupancy } from "../bookings/booking-policy.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import { PrismaService } from "../prisma.service.js";
import { AppException } from "../common/errors/app.exception.js";
import { ErrorCode } from "../common/errors/error-codes.js";
import { recordAudit } from "../common/audit-log.js";
import { normalizeEquipment } from "./room-equipment.js";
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
      where: { deletedAt: null, active: role === "ADMIN" ? undefined : true },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      include: { files: roomPhoto },
    });
    return rooms.map((room) => this.withPhoto(room));
  }

  async findVisibleRoom(id: string, role: UserRole) {
    const room = await this.prisma.room.findUnique({
      where: { id, deletedAt: null },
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
    let active = dto.active ?? true;
    if (dto.type === "study" && dto.availableHours && !hasStudyHours(dto.availableHours))
      active = false;
    const room = await tx.room.create({
      data: {
        id,
        name: dto.name,
        type: dto.type,
        capacity: dto.capacity,
        location: dto.location,
        active,
        availableHours: dto.availableHours,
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
    const before = await tx.room.findUnique({ where: { id, deletedAt: null } });
    if (!before) throw new AppException(404, ErrorCode.NOT_FOUND, "Room not found");
    let active = dto.active ?? before.active;
    if ((dto.type ?? before.type) === "study" && !hasStudyHours(dto.availableHours ?? before.availableHours)) {
      if (dto.active === true && dto.availableHours === undefined)
        throw new AppException(409, ErrorCode.STUDY_HOURS_REQUIRED,
          "Select at least four consecutive available hours before enabling this study room");
      active = false;
    }
    const equipment = normalizeEquipment(dto.equipment ?? before.equipment);
    const now = this.clock.now();
    const availableHours = dto.availableHours;
    if (active && availableHours !== undefined) {
      const bookings = await tx.booking.findMany({
        where: { roomId: id, status: { in: ["pending", "confirmed"] }, endsAt: { gt: now } },
        select: { startsAt: true, endsAt: true },
      });
      if (bookings.some((booking) => !withinRoomHours({ availableHours }, booking.startsAt, booking.endsAt)))
        throw new AppException(409, ErrorCode.ROOM_HOURS_CONFLICT,
          "Finish or cancel reservations outside the selected hours before changing them");
    }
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
      !active
        ? await this.cancelFutureBookings(tx, before, "room.disabled", actorId, now)
        : [];
    const room = await tx.room.update({
      where: { id },
      data: {
        name: dto.name,
        type: dto.type,
        capacity: dto.capacity,
        location: dto.location,
        active,
        availableHours: dto.availableHours,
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

  /**
   * Deletes a room for good: upcoming bookings are cancelled, its files are erased
   * and it disappears from the site. Past bookings keep pointing at the hidden row.
   */
  async remove(id: string, actorId: string) {
    const result = await this.prisma.$transaction(
      async (tx): Promise<RoomMutation> => {
        // Same lock as booking creation, so no booking can slip in while deleting.
        await tx.$queryRaw`SELECT "id" FROM "Room" WHERE "id" = ${id} FOR UPDATE`;
        const before = await tx.room.findUnique({ where: { id, deletedAt: null } });
        if (!before) throw new AppException(404, ErrorCode.NOT_FOUND, "Room not found");
        const now = this.clock.now();
        const running = await tx.booking.findFirst({
          where: { roomId: id, status: "confirmed", startsAt: { lte: now }, endsAt: { gt: now } },
          select: { id: true },
        });
        if (running)
          throw new AppException(
            409,
            ErrorCode.ROOM_HAS_ACTIVE_BOOKING,
            "The room cannot be deleted while a booking is running",
          );
        const cancelled = await this.cancelFutureBookings(
          tx,
          before,
          "room.deleted",
          actorId,
          now,
        );
        const files = await tx.roomFile.deleteMany({ where: { roomId: id } });
        const room = await tx.room.update({
          where: { id },
          data: { active: false, deletedAt: now },
        });
        // No targetId: the room page no longer exists.
        const recipients = await this.notifications.notifyAdmins(
          tx,
          "Room deleted",
          `${room.name} was deleted.`,
          {
            type: "room.deleted",
            targetType: "room",
            data: { roomName: room.name, cancelledCount: cancelled.length },
          },
        );
        await recordAudit(tx, {
          actorId,
          action: "room.deleted",
          targetType: "room",
          targetId: id,
          before: { ...before },
          after: { cancelledCount: cancelled.length, deletedFiles: files.count },
        });
        return { room, cancelled, recipients };
      },
      { maxWait: 10_000, timeout: 15_000 },
    );
    this.publish(result);
    return { id };
  }

  private async cancelFutureBookings(
    tx: Prisma.TransactionClient,
    room: Room,
    reason: "room.disabled" | "room.deleted",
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
          cancellationReason: reason,
          cancelledBy: actorId ?? null,
        },
      });
      if (booking.userId)
        await this.notifications.createInTransaction(
          tx,
          booking.userId,
          "Booking cancelled",
          `Your booking for ${room.name} was cancelled because the room was ${reason === "room.deleted" ? "deleted" : "disabled"}.`,
          {
            type: "booking.cancelled",
            targetType: "booking",
            targetId: booking.id,
            data: { roomName: room.name, reason },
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
          reason,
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
      deletedAt: null,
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
    };
  }
}

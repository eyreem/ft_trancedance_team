import { NotificationsService } from "../notifications/notifications.service.js";
import { CampusChanges } from "../bookings/campus-changes.js";
import { Injectable } from "@nestjs/common";
import { Prisma, type Room, type UserRole } from "@prisma/client";
import { PrismaService } from "../prisma.service.js";
import { AppException } from "../common/errors/app.exception.js";
import { ErrorCode } from "../common/errors/error-codes.js";
import { recordAudit } from "../common/audit-log.js";
import type { CreateRoomDto, UpdateRoomDto } from "./room-input.dto.js";
import type { RoomQueryDto } from "./room-query.dto.js";

@Injectable()
export class RoomsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: CampusChanges,
    private readonly notifications: NotificationsService,
  ) {}

  async listPublic() {
    const rooms = await this.prisma.room.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
    });
    return {
      rooms: rooms.map((room) => ({
        id: room.id,
        name: room.name,
        capacity: room.capacity,
        available: room.active,
      })),
    };
  }

  async getPublic(id: string) {
    const room = await this.findVisibleRoom(id, "STUDENT");
    return {
      id: room.id,
      name: room.name,
      capacity: room.capacity,
      available: room.active,
    };
  }

  async searchPublic(query: RoomQueryDto) {
    const results = await this.search(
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
      rooms: results.items.map((room) => ({
        id: room.id,
        name: room.name,
        capacity: room.capacity,
        available: room.active,
      })),
    };
  }

  list(role: UserRole): Promise<Room[]> {
    return this.prisma.room.findMany({
      where: role === "ADMIN" ? {} : { active: true },
      orderBy: [{ name: "asc" }, { id: "asc" }],
    });
  }

  async findVisibleRoom(id: string, role: UserRole): Promise<Room> {
    const room = await this.prisma.room.findUnique({ where: { id } });
    // A student must not discover a closed room by guessing its ID.
    if (!room || (!room.active && role !== "ADMIN")) {
      throw new AppException(404, ErrorCode.NOT_FOUND, "Room not found");
    }
    return room;
  }

  async create(dto: CreateRoomDto, actorId?: string) {
    const result = await this.prisma.$transaction(async (transaction) => {
      const created = await transaction.room.create({ data: dto });
      if (actorId)
        await recordAudit(transaction, {
          actorId,
          action: "room.created",
          targetType: "room",
          targetId: created.id,
          after: {
            name: created.name,
            type: created.type,
            capacity: created.capacity,
            location: created.location,
            active: created.active,
          },
        });
      const recipients = await this.notifications.notifyAdmins(
        transaction,
        "Room created",
        `${created.name} was added.`,
        {
          type: "room.created",
          targetType: "room",
          targetId: created.id,
          data: { roomName: created.name },
        },
        actorId,
      );
      return { room: created, recipients };
    });
    this.notifications.publishFor(result.recipients);
    this.events.publish({ kind: "room.changed", roomId: result.room.id });
    return result.room;
  }

  async update(id: string, dto: UpdateRoomDto, actorId?: string) {
    try {
      // UPDATE locks this room row, as booking creation does. Existing bookings
      // are preserved when a room is disabled; no new ones can be accepted.
      const result = await this.prisma.$transaction(async (transaction) => {
        await transaction.$queryRaw`SELECT "id" FROM "Room" WHERE "id" = ${id} FOR UPDATE`;
        const before = await transaction.room.findUnique({ where: { id } });
        if (!before)
          throw new AppException(404, ErrorCode.NOT_FOUND, "Room not found");
        const updated = await transaction.room.update({
          where: { id },
          data: dto,
        });
        if (actorId)
          await recordAudit(transaction, {
            actorId,
            action: "room.updated",
            targetType: "room",
            targetId: id,
            before: {
              name: before.name,
              type: before.type,
              capacity: before.capacity,
              location: before.location,
              active: before.active,
              equipment: before.equipment,
            },
            after: {
              name: updated.name,
              type: updated.type,
              capacity: updated.capacity,
              location: updated.location,
              active: updated.active,
              equipment: updated.equipment,
            },
          });
        const action =
          before.active && !updated.active ? "disabled" : "updated";
        const recipients = await this.notifications.notifyAdmins(
          transaction,
          `Room ${action}`,
          `${updated.name} was ${action}.`,
          {
            type: `room.${action}`,
            targetType: "room",
            targetId: id,
            data: { roomName: updated.name, active: updated.active },
          },
          actorId,
        );
        return { room: updated, recipients };
      });
      this.notifications.publishFor(result.recipients);
      this.events.publish({ kind: "room.changed", roomId: result.room.id });
      return result.room;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2025"
      ) {
        throw new AppException(404, ErrorCode.NOT_FOUND, "Room not found");
      }
      throw error;
    }
  }

  async search(query: RoomQueryDto, role: UserRole) {
    if (role !== "ADMIN" && query.active === false) {
      throw new AppException(
        403,
        ErrorCode.FORBIDDEN,
        "Only administrators can search closed rooms",
      );
    }
    const where: Prisma.RoomWhereInput = {
      active: role === "ADMIN" ? query.active : true,
      type: query.type,
      capacity: { gte: query.minCapacity },
      location: query.location
        ? { contains: query.location, mode: "insensitive" }
        : undefined,
      equipment: query.equipment ? { hasEvery: query.equipment } : undefined,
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
        }),
        this.prisma.room.count({ where }),
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    return { items, total, page: query.page, pageSize: query.pageSize };
  }
}

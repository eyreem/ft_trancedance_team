import { Injectable } from "@nestjs/common";
import { AppException } from "../common/errors/app.exception.js";
import { ErrorCode } from "../common/errors/error-codes.js";
import { PrismaService } from "../prisma.service.js";
import type { RoomQueryDto } from "./room-query.dto.js";

export type PublicRoom = {
  id: string;
  name: string;
  capacity: number;
  available: boolean;
};

@Injectable()
export class RoomsService {
  constructor(private readonly prisma: PrismaService) {}

  async listPublic(): Promise<{ rooms: PublicRoom[] }> {
    const rooms = await this.prisma.room.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    });
    return { rooms: rooms.map((room) => this.toPublic(room)) };
  }

  async getPublic(id: string): Promise<PublicRoom> {
    const room = await this.prisma.room.findFirst({
      where: { id, isActive: true },
    });
    if (!room) {
      throw new AppException(404, ErrorCode.NOT_FOUND, "Room not found");
    }
    return this.toPublic(room);
  }

  async searchPublic(query: RoomQueryDto): Promise<{ rooms: PublicRoom[] }> {
    const rooms = await this.prisma.room.findMany({
      where: {
        isActive: true,
        ...(query.search
          ? { name: { contains: query.search, mode: "insensitive" } }
          : {}),
      },
      orderBy: { name: "asc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    });
    return { rooms: rooms.map((room) => this.toPublic(room)) };
  }

  private toPublic(room: {
    id: string;
    name: string;
    capacity: number;
    isActive: boolean;
  }): PublicRoom {
    return {
      id: room.id,
      name: room.name,
      capacity: room.capacity,
      available: room.isActive,
    };
  }
}

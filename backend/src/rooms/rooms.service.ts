import { Injectable } from "@nestjs/common";
import { AppException } from "../common/errors/app.exception.js";
import { ErrorCode } from "../common/errors/error-codes.js";
import { PrismaService } from "../prisma.service.js";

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
      where: { active: true },
      orderBy: { name: "asc" },
    });
    return { rooms: rooms.map((room) => this.toPublic(room)) };
  }

  async getPublic(id: string): Promise<PublicRoom> {
    const room = await this.prisma.room.findFirst({
      where: { id, active: true },
    });
    if (!room) {
      throw new AppException(404, ErrorCode.NOT_FOUND, "Room not found");
    }
    return this.toPublic(room);
  }

  private toPublic(room: {
    id: string;
    name: string;
    capacity: number;
    active: boolean;
  }): PublicRoom {
    return {
      id: room.id,
      name: room.name,
      capacity: room.capacity,
      available: room.active,
    };
  }
}

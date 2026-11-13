import { Injectable } from "@nestjs/common";
import { AppException } from "../common/errors/app.exception.js";
import { ErrorCode } from "../common/errors/error-codes.js";
import { PrismaService } from "../prisma.service.js";
import type { CreateBookingDto } from "./dto/create-booking.dto.js";

export type PublicBooking = {
  id: string;
  roomId: string;
  startTime: string;
  endTime: string;
  createdAt: string;
};

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  async listForApiKey(
    apiKeyId: string,
  ): Promise<{ bookings: PublicBooking[] }> {
    const bookings = await this.prisma.booking.findMany({
      where: { apiKeyId },
      orderBy: { startTime: "asc" },
    });
    return { bookings: bookings.map((booking) => this.toPublic(booking)) };
  }

  async getForApiKey(id: string, apiKeyId: string): Promise<PublicBooking> {
    const booking = await this.prisma.booking.findFirst({
      where: { id, apiKeyId },
    });
    if (!booking) {
      throw new AppException(404, ErrorCode.NOT_FOUND, "Booking not found");
    }
    return this.toPublic(booking);
  }

  async createForApiKey(
    apiKeyId: string,
    dto: CreateBookingDto,
  ): Promise<PublicBooking> {
    const startTime = new Date(dto.startTime);
    const endTime = new Date(dto.endTime);
    if (
      !Number.isFinite(startTime.getTime()) ||
      !Number.isFinite(endTime.getTime()) ||
      startTime >= endTime ||
      startTime <= new Date()
    ) {
      throw new AppException(
        400,
        ErrorCode.VALIDATION_ERROR,
        "Booking must have a future start time before its end time",
      );
    }

    const room = await this.prisma.room.findFirst({
      where: { id: dto.roomId, isActive: true },
    });
    if (!room) {
      throw new AppException(404, ErrorCode.NOT_FOUND, "Room not found");
    }

    const conflict = await this.prisma.booking.findFirst({
      where: {
        roomId: dto.roomId,
        startTime: { lt: endTime },
        endTime: { gt: startTime },
      },
    });
    if (conflict) {
      throw new AppException(
        409,
        ErrorCode.CONFLICT,
        "Room is already booked for this period",
      );
    }

    const booking = await this.prisma.booking.create({
      data: {
        roomId: dto.roomId,
        apiKeyId,
        startTime,
        endTime,
      },
    });
    return this.toPublic(booking);
  }

  private toPublic(booking: {
    id: string;
    roomId: string;
    startTime: Date;
    endTime: Date;
    createdAt: Date;
  }): PublicBooking {
    return {
      id: booking.id,
      roomId: booking.roomId,
      startTime: booking.startTime.toISOString(),
      endTime: booking.endTime.toISOString(),
      createdAt: booking.createdAt.toISOString(),
    };
  }
}

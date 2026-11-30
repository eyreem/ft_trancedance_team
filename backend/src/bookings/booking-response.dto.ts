import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { BookingStatus } from "@prisma/client";
import { RoomResponseDto } from "../rooms/room-response.dto.js";

export class BookingResponseDto {
  @ApiProperty({ format: "uuid" })
  id: string;

  @ApiPropertyOptional({ format: "uuid", nullable: true })
  userId: string | null;

  @ApiProperty({ format: "uuid" })
  roomId: string;

  @ApiPropertyOptional({ format: "uuid", nullable: true })
  apiKeyId: string | null;

  @ApiProperty({
    enum: ["study", "meeting"],
    description: "Room type saved when the booking was created",
  })
  roomType: "study" | "meeting";

  @ApiProperty({
    example: 3,
    description:
      "1 and 2 identify preserved older rules; 3 uses fixed study sessions and shared places",
  })
  policyVersion: number;

  @ApiProperty({ format: "date-time" })
  startsAt: Date;

  @ApiProperty({ format: "date-time" })
  endsAt: Date;

  @ApiPropertyOptional({ format: "date-time", nullable: true })
  startTime: Date | null;

  @ApiPropertyOptional({ format: "date-time", nullable: true })
  endTime: Date | null;

  @ApiProperty({ enum: BookingStatus })
  status: BookingStatus;

  @ApiProperty({ format: "date-time" })
  createdAt: Date;

  @ApiPropertyOptional({ format: "date-time", nullable: true })
  cancelledAt: Date | null;

  @ApiPropertyOptional({ format: "date-time", nullable: true })
  reviewedAt: Date | null;

  @ApiPropertyOptional({ nullable: true })
  reviewedBy: string | null;

  @ApiPropertyOptional({ nullable: true })
  reviewReason: string | null;
}

class BookingStudentDto {
  @ApiProperty() name: string;
  @ApiProperty() email: string;
}

export class BookingWithRoomResponseDto extends BookingResponseDto {
  @ApiProperty({ type: RoomResponseDto })
  room: RoomResponseDto;

  @ApiProperty({ type: BookingStudentDto, nullable: true })
  user: BookingStudentDto | null;
}

export class BookingListResponseDto {
  @ApiProperty({ type: [BookingWithRoomResponseDto] })
  items: BookingWithRoomResponseDto[];

  @ApiProperty({ minimum: 0 })
  total: number;

  @ApiProperty({ minimum: 1, example: 1 })
  page: number;

  @ApiProperty({ minimum: 1, maximum: 100, example: 20 })
  pageSize: number;
}

export class BookingWeekDto {
  @ApiProperty({ format: "date" }) startsOn!: string;
  @ApiProperty({ format: "date" }) endsOn!: string;
  @ApiProperty({ format: "date-time" }) startsAt!: string;
  @ApiProperty({ format: "date-time" }) endsAt!: string;
  @ApiProperty({
    type: [String],
    description: "Seven campus dates, Monday to Sunday",
  })
  days!: string[];
}

export class BookingPolicyDto {
  @ApiProperty({ example: "Africa/Casablanca" }) timezone!: string;
  @ApiProperty({ type: BookingWeekDto }) week!: BookingWeekDto;
  @ApiProperty({ example: { meeting: 60, study: 240 }, type: Object })
  durationMinutes!: { meeting: number; study: number };
  @ApiProperty({ example: 1 }) dailyLimitPerType!: number;
  @ApiProperty({ example: 3 }) weeklyLimitPerType!: number;
  @ApiProperty({
    example: true,
    description:
      "Pending cancellations and confirmed cancellations more than 30 minutes before the start restore quota. Late confirmed cancellations do not.",
  })
  cancellationRestoresQuota!: boolean;
  @ApiProperty({ example: 30 }) lateCancellationMinutes!: number;
  @ApiProperty({ example: true }) lateCancellationBlocksDay!: boolean;
  @ApiProperty({ type: [Number], example: [8, 12, 16] }) studyStartHours!: number[];
  @ApiProperty({ example: "one-seat" }) studyBookingReserves!: string;
  @ApiProperty({ example: true }) requiresAdminApproval!: boolean;
  @ApiProperty({ example: false }) pendingReservesRoom!: boolean;
}

export class BookingUsageDto extends BookingPolicyDto {
  @ApiProperty({ format: "uuid" }) userId!: string;
  @ApiProperty({ example: { meeting: 1, study: 0 }, type: Object }) used!: {
    meeting: number;
    study: number;
  };
  @ApiProperty({ example: { meeting: 2, study: 3 }, type: Object })
  remaining!: { meeting: number; study: number };
  @ApiProperty({
    type: "array",
    items: {
      type: "object",
      properties: {
        date: { type: "string", format: "date" },
        meeting: { type: "integer" },
        study: { type: "integer" },
        blocked: { type: "boolean" },
      },
    },
  })
  days!: { date: string; meeting: number; study: number; blocked: boolean }[];
}

export class AvailabilitySlotDto {
  @ApiProperty({ format: "date-time" }) startsAt!: string;
  @ApiProperty({ format: "date-time" }) endsAt!: string;
  @ApiProperty({ description: "Campus timestamp with its actual UTC offset" })
  localStart!: string;
  @ApiProperty() localEnd!: string;
  @ApiProperty({
    description: "Room is active, equipped and has a free place for the whole interval",
  })
  available!: boolean;
  @ApiProperty({
    description: "Free study seats, or 0/1 for an exclusive meeting room",
    example: 3,
  })
  remainingPlaces!: number;
  @ApiProperty({
    description: "This student can book it, including personal quota and overlap checks",
  })
  bookable!: boolean;
  @ApiProperty({ type: String, nullable: true, example: "DAILY_BOOKING_LIMIT" })
  reason!: string | null;
}

export class RoomAvailabilityDto {
  @ApiProperty({ format: "uuid" }) roomId!: string;
  @ApiProperty({ format: "date" }) date!: string;
  @ApiProperty() timezone!: string;
  @ApiProperty() roomActive!: boolean;
  @ApiProperty() equipmentComplete!: boolean;
  @ApiProperty({ example: 240 }) durationMinutes!: number;
  @ApiProperty({ type: BookingWeekDto }) week!: BookingWeekDto;
  @ApiProperty() withinBookingWeek!: boolean;
  @ApiProperty({ type: String, nullable: true }) userId!: string | null;
  @ApiProperty({ type: BookingUsageDto, nullable: true })
  usage!: BookingUsageDto | null;
  @ApiProperty({ type: [AvailabilitySlotDto] }) slots!: AvailabilitySlotDto[];
}

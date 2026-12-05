import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import {
  ApiKeyGuard,
  ApiKeyScopes,
  type ApiKeyRequest,
} from "../api-keys/api-key.guard.js";
import { ApiErrorDto } from "../common/errors/api-error.dto.js";
import { BookingsService } from "../bookings/bookings.service.js";
import { CreateBookingDto } from "../bookings/dto/create-booking.dto.js";
import { RoomResponseDto } from "../rooms/room-response.dto.js";
import { RoomsService } from "../rooms/rooms.service.js";
import { RoomQueryDto } from "../rooms/room-query.dto.js";
import {
  BookingPolicyDto,
  BookingUsageDto,
  RoomAvailabilityDto,
} from "../bookings/booking-response.dto.js";
import { AvailabilityQueryDto } from "../bookings/booking.dto.js";
import { BookingQueryDto } from "../bookings/dto/booking-query.dto.js";
import {
  CreateRoomDto,
  UpdateRoomDto,
  ReplaceRoomDto,
} from "../rooms/room-input.dto.js";

@ApiTags("public-api")
@ApiBearerAuth()
@Controller("api/public")
@UseGuards(ApiKeyGuard)
@ApiUnauthorizedResponse({ type: ApiErrorDto })
@ApiResponse({
  status: 403,
  description: "The API key does not have the required scope.",
  type: ApiErrorDto,
})
@ApiResponse({
  status: 429,
  description: "The API key exceeded its fixed-window request limit.",
  type: ApiErrorDto,
  headers: {
    "X-RateLimit-Limit": { description: "Maximum requests in the window." },
    "X-RateLimit-Remaining": { description: "Requests remaining." },
    "Retry-After": { description: "Seconds until the window resets." },
  },
})
export class PublicApiController {
  constructor(
    private readonly roomsService: RoomsService,
    private readonly bookingsService: BookingsService,
  ) {}

  @Get("rooms")
  @ApiKeyScopes("rooms:read")
  @ApiOperation({ summary: "List active rooms" })
  @ApiOkResponse({
    schema: {
      example: {
        rooms: [
          {
            id: "550e8400-e29b-41d4-a716-446655440000",
            name: "Conference Room",
            type: "meeting",
            capacity: 20,
            location: "First floor",
            active: true,
            equipment: ["wifi", "power"],
            availableHours: [8, 9, 10, 14, 15],
            available: true,
          },
        ],
      },
    },
  })
  listRooms(): ReturnType<RoomsService["listPublic"]> {
    return this.roomsService.listPublic();
  }

  @Get("rooms/search")
  @ApiKeyScopes("rooms:read")
  @ApiOperation({ summary: "Search active rooms with numeric pagination" })
  @ApiOkResponse({ schema: { example: { rooms: [] } } })
  searchRooms(
    @Query() query: RoomQueryDto,
  ): ReturnType<RoomsService["searchPublic"]> {
    return this.roomsService.searchPublic(query);
  }

  @Get("booking-policy")
  @ApiOkResponse({ type: BookingPolicyDto })
  @ApiKeyScopes("rooms:read")
  @ApiOperation({
    summary: "Current campus week, room-type durations and student limits",
  })
  bookingPolicy() {
    return this.bookingsService.policy();
  }

  @Get("rooms/:id/availability")
  @ApiOkResponse({ type: RoomAvailabilityDto })
  @ApiKeyScopes("bookings:read")
  @ApiOperation({
    summary:
      "Room availability and eligibility for the student linked to this key",
  })
  availability(
    @Param("id") id: string,
    @Query() query: AvailabilityQueryDto,
    @Req() request: ApiKeyRequest,
  ) {
    return this.bookingsService.availabilityForApiKey(
      request.apiKey!,
      id,
      query.date,
    );
  }

  @Get("rooms/:id")
  @ApiKeyScopes("rooms:read")
  @ApiOperation({ summary: "Get an active room" })
  @ApiOkResponse({
    schema: {
      example: {
        id: "550e8400-e29b-41d4-a716-446655440000",
        name: "Conference Room",
        type: "meeting",
        capacity: 20,
        location: "First floor",
        active: true,
        equipment: ["wifi", "power"],
        availableHours: [8, 9, 10, 14, 15],
        available: true,
      },
    },
  })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  getRoom(@Param("id") id: string): ReturnType<RoomsService["getPublic"]> {
    return this.roomsService.getPublic(id);
  }

  @Post("rooms")
  @ApiKeyScopes("rooms:write")
  @ApiOperation({ summary: "Create a room" })
  @ApiCreatedResponse({ type: RoomResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorDto })
  createRoom(
    @Body() dto: CreateRoomDto,
    @Req() request: ApiKeyRequest,
  ): ReturnType<RoomsService["create"]> {
    return this.roomsService.create(dto, `api-key:${request.apiKey!}`);
  }

  @Patch("rooms/:id")
  @ApiKeyScopes("rooms:write")
  @ApiOperation({ summary: "Update a room" })
  @ApiOkResponse({ type: RoomResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorDto })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  updateRoom(
    @Param("id") id: string,
    @Body() dto: UpdateRoomDto,
    @Req() request: ApiKeyRequest,
  ): ReturnType<RoomsService["update"]> {
    return this.roomsService.update(id, dto, `api-key:${request.apiKey!}`);
  }

  @Put("rooms/:id")
  @ApiKeyScopes("rooms:write")
  @ApiOperation({
    summary: "Replace every editable room field; this is not a partial update",
  })
  @ApiOkResponse({ type: RoomResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorDto })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  replaceRoom(
    @Param("id") id: string,
    @Body() dto: ReplaceRoomDto,
    @Req() request: ApiKeyRequest,
  ) {
    return this.roomsService.update(id, dto, `api-key:${request.apiKey!}`);
  }

  @Delete("rooms/:id")
  @ApiKeyScopes("rooms:write")
  @ApiOperation({ summary: "Deactivate a room" })
  @ApiOkResponse({ schema: { example: { id: "uuid", active: false } } })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  deactivateRoom(
    @Param("id") id: string,
    @Req() request: ApiKeyRequest,
  ): ReturnType<RoomsService["update"]> {
    return this.roomsService.update(
      id,
      { active: false },
      `api-key:${request.apiKey!}`,
    );
  }

  @Get("bookings")
  @ApiKeyScopes("bookings:read")
  @ApiOperation({ summary: "List bookings owned by the API key" })
  @ApiOkResponse({
    schema: {
      example: {
        bookings: [
          {
            id: "650e8400-e29b-41d4-a716-446655440000",
            roomId: "550e8400-e29b-41d4-a716-446655440000",
            startTime: "2026-11-20T10:00:00.000Z",
            endTime: "2026-11-20T11:00:00.000Z",
            createdAt: "2026-11-13T10:00:00.000Z",
            status: "confirmed",
          },
        ],
      },
    },
  })
  listBookings(
    @Req() request: ApiKeyRequest,
    @Query() query: BookingQueryDto,
  ): ReturnType<BookingsService["listForApiKey"]> {
    return this.bookingsService.listForApiKey(request.apiKey!, query);
  }

  @Post("bookings")
  @HttpCode(201)
  @ApiKeyScopes("bookings:write")
  @ApiOperation({ summary: "Book an available room immediately",
    description: "Use startTime from a current availability slot’s startsAt. A 201 response confirms the booking and reserves its capacity immediately." })
  @ApiCreatedResponse({
    schema: {
      example: {
        id: "650e8400-e29b-41d4-a716-446655440000",
        roomId: "550e8400-e29b-41d4-a716-446655440000",
        startTime: "2026-11-20T10:00:00.000Z",
        endTime: "2026-11-20T11:00:00.000Z",
        createdAt: "2026-11-13T10:00:00.000Z",
        status: "confirmed",
      },
    },
  })
  @ApiBadRequestResponse({ type: ApiErrorDto })
  @ApiConflictResponse({ type: ApiErrorDto })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  createBooking(
    @Req() request: ApiKeyRequest,
    @Body() dto: CreateBookingDto,
  ): ReturnType<BookingsService["createForApiKey"]> {
    return this.bookingsService.createForApiKey(request.apiKey!, dto);
  }

  @Get("bookings/usage")
  @ApiOkResponse({ type: BookingUsageDto })
  @ApiKeyScopes("bookings:read")
  @ApiOperation({
    summary: "Student usage shared with browser bookings and other keys",
  })
  bookingUsage(@Req() request: ApiKeyRequest) {
    return this.bookingsService.usageForApiKey(request.apiKey!);
  }

  @Get("bookings/:id")
  @ApiKeyScopes("bookings:read")
  @ApiOperation({ summary: "Get a booking owned by the API key" })
  @ApiOkResponse({
    schema: {
      example: {
        id: "650e8400-e29b-41d4-a716-446655440000",
        roomId: "550e8400-e29b-41d4-a716-446655440000",
        startTime: "2026-11-20T10:00:00.000Z",
        endTime: "2026-11-20T11:00:00.000Z",
        createdAt: "2026-11-13T10:00:00.000Z",
        status: "confirmed",
      },
    },
  })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  getBooking(
    @Req() request: ApiKeyRequest,
    @Param("id") id: string,
  ): ReturnType<BookingsService["getForApiKey"]> {
    return this.bookingsService.getForApiKey(id, request.apiKey!);
  }
  @Delete("bookings/:id")
  @ApiKeyScopes("bookings:write")
  @ApiOperation({
    summary: "Cancel an upcoming booking created by this API key",
  })
  @ApiOkResponse({ schema: { example: { id: "uuid", status: "cancelled" } } })
  @ApiConflictResponse({ type: ApiErrorDto })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  cancelBooking(@Param("id") id: string, @Req() request: ApiKeyRequest) {
    return this.bookingsService.cancelForApiKey(id, request.apiKey!);
  }
}

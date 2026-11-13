import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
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
import { RoomsService } from "../rooms/rooms.service.js";

@ApiTags("public-api")
@ApiBearerAuth()
@Controller("api/public")
@UseGuards(ApiKeyGuard)
@ApiUnauthorizedResponse({ type: ApiErrorDto })
export class PublicApiController {
  constructor(
    private readonly roomsService: RoomsService,
    private readonly bookingsService: BookingsService,
  ) {}

  @Get("rooms")
  @ApiKeyScopes("rooms:read")
  @ApiOperation({ summary: "List active rooms" })
  @ApiOkResponse({ schema: { example: { rooms: [] } } })
  listRooms(): ReturnType<RoomsService["listPublic"]> {
    return this.roomsService.listPublic();
  }

  @Get("rooms/:id")
  @ApiKeyScopes("rooms:read")
  @ApiOperation({ summary: "Get an active room" })
  @ApiOkResponse({
    schema: {
      example: { id: "room-id", name: "Room A", capacity: 20, available: true },
    },
  })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  getRoom(@Param("id") id: string): ReturnType<RoomsService["getPublic"]> {
    return this.roomsService.getPublic(id);
  }

  @Get("bookings")
  @ApiKeyScopes("bookings:read")
  @ApiOperation({ summary: "List bookings owned by the API key" })
  @ApiOkResponse({ schema: { example: { bookings: [] } } })
  listBookings(
    @Req() request: ApiKeyRequest,
  ): ReturnType<BookingsService["listForApiKey"]> {
    return this.bookingsService.listForApiKey(request.apiKey!);
  }

  @Post("bookings")
  @HttpCode(201)
  @ApiKeyScopes("bookings:write")
  @ApiOperation({ summary: "Create a booking using shared booking rules" })
  @ApiCreatedResponse({
    schema: { example: { id: "booking-id", roomId: "room-id" } },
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

  @Get("bookings/:id")
  @ApiKeyScopes("bookings:read")
  @ApiOperation({ summary: "Get a booking owned by the API key" })
  @ApiOkResponse({
    schema: { example: { id: "booking-id", roomId: "room-id" } },
  })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  getBooking(
    @Req() request: ApiKeyRequest,
    @Param("id") id: string,
  ): ReturnType<BookingsService["getForApiKey"]> {
    return this.bookingsService.getForApiKey(id, request.apiKey!);
  }
}

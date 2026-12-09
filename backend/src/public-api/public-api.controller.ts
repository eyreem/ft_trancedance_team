import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Req,
  UseGuards,
} from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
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
import { RoomResponseDto } from "../rooms/room-response.dto.js";
import { RoomsService } from "../rooms/rooms.service.js";
import {
  CreateRoomDto,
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
  createRoom(@Body() dto: CreateRoomDto): ReturnType<RoomsService["create"]> {
    return this.roomsService.create(dto);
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

}

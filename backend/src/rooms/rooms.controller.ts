import { roomAndBookingManagers } from "../auth/authorization-permissions.js";
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { ApiErrorDto } from "../shared/errors/api-error.dto.js";
import type { Response } from "express";
import { AccountStatusGuard } from "../auth/account-status.guard.js";
import { CurrentUser, Roles } from "../auth/auth.decorators.js";
import { SessionGuard } from "../auth/session.guard.js";
import { RolesGuard } from "../auth/roles.guard.js";
import type { AuthenticatedUser } from "../auth/authorization.types.js";
import { BookingsService } from "../bookings/bookings.service.js";
import { RoomAvailabilityDto } from "../bookings/dto/booking-response.dto.js";
import { AvailabilityQueryDto } from "../bookings/dto/booking.dto.js";
import { RoomsService } from "./rooms.service.js";
import { RoomResponseDto } from "./room-response.dto.js";
import { RoomSearchResponseDto } from "./room-search-response.dto.js";
import { CreateRoomDto, UpdateRoomDto } from "./room-mutation.dto.js";
import { ExportRoomsDto, RoomQueryDto } from "./room-query.dto.js";
import {
  MAX_IMPORT_BYTES,
  RoomImportExportService,
} from "./room-import-export.service.js";

@ApiTags("rooms")
@ApiCookieAuth()
@Controller("rooms")
@UseGuards(SessionGuard, AccountStatusGuard, RolesGuard)
export class RoomsController {
  constructor(
    private readonly rooms: RoomsService,
    private readonly bookings: BookingsService,
    private readonly transfer: RoomImportExportService,
  ) {}

  @Get()
  @ApiOkResponse({ type: RoomResponseDto, isArray: true })
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  @ApiForbiddenResponse({ type: ApiErrorDto })
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.rooms.list(user.role);
  }

  @Get("search")
  @ApiOkResponse({ type: RoomSearchResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorDto })
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  @ApiForbiddenResponse({ type: ApiErrorDto })
  search(@Query() query: RoomQueryDto, @CurrentUser() user: AuthenticatedUser) {
    return this.rooms.search(query, user.role);
  }

  @Get("export")
  @Roles("ADMIN")
  async export(
    @Query() query: ExportRoomsDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    response.setHeader(
      "Content-Disposition",
      `attachment; filename="rooms.${query.format}"`,
    );
    response.setHeader(
      "Content-Type",
      query.format === "csv"
        ? "text/csv; charset=utf-8"
        : "application/json; charset=utf-8",
    );
    return this.transfer.exportRooms(query.format);
  }

  @Post("import")
  @Roles("ADMIN")
  @UseInterceptors(
    FileInterceptor("file", {
      limits: { fileSize: MAX_IMPORT_BYTES, files: 1, fields: 0 },
    }),
  )
  import(
    @Body() payload: unknown,
    @CurrentUser() actor: AuthenticatedUser,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.transfer.importRooms(payload, file, actor.id);
  }

  @Post()
  @Roles(...roomAndBookingManagers)
  @ApiCreatedResponse({ type: RoomResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorDto })
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  @ApiForbiddenResponse({ type: ApiErrorDto })
  create(@Body() dto: CreateRoomDto) {
    return this.rooms.create(dto);
  }

  @Get(":id/availability")
  @ApiOkResponse({ type: RoomAvailabilityDto })
  availability(
    @Param("id") id: string,
    @Query() query: AvailabilityQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.bookings.availability(id, query.date, user, query.userId);
  }

  @Get(":id")
  @ApiOkResponse({ type: RoomResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  details(@Param("id") id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.rooms.findVisibleRoom(id, user.role);
  }

  @Patch(":id")
  @Roles(...roomAndBookingManagers)
  @ApiOkResponse({ type: RoomResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorDto })
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  @ApiForbiddenResponse({ type: ApiErrorDto })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  update(
    @Param("id") id: string,
    @Body() dto: UpdateRoomDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.rooms.update(id, dto, actor.id);
  }

  @Delete(":id")
  @Roles(...roomAndBookingManagers)
  @ApiOkResponse({ type: RoomResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  @ApiForbiddenResponse({ type: ApiErrorDto })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  deactivate(@Param("id") id: string, @CurrentUser() actor: AuthenticatedUser) {
    return this.rooms.update(id, { active: false }, actor.id);
  }

  @Delete(":id/permanent")
  @Roles(...roomAndBookingManagers)
  @ApiOkResponse({ schema: { example: { id: "uuid" } } })
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  @ApiForbiddenResponse({ type: ApiErrorDto })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  @ApiConflictResponse({ type: ApiErrorDto })
  remove(@Param("id") id: string, @CurrentUser() actor: AuthenticatedUser) {
    return this.rooms.remove(id, actor.id);
  }
}

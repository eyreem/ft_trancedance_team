import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ApiCookieAuth, ApiTags } from "@nestjs/swagger";
import { SessionGuard } from "../auth/session.guard.js";
import { AccountStatusGuard } from "../auth/account-status.guard.js";
import { RolesGuard } from "../auth/roles.guard.js";
import { CurrentUser, Roles } from "../auth/decorators.js";
import type { AuthenticatedUser } from "../auth/authorization.types.js";
import { BookingsService } from "./bookings.service.js";
import { BookingQueryDto, CreateBookingDto } from "./booking.dto.js";

@ApiTags("bookings")
@ApiCookieAuth()
@Controller("bookings")
@UseGuards(SessionGuard, AccountStatusGuard, RolesGuard)
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Post()
  @Roles("STUDENT")
  create(
    @Body() dto: CreateBookingDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.bookings.create(dto, user);
  }

  @Get()
  list(
    @Query() query: BookingQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.bookings.list(query, user);
  }

  @Patch(":id/cancel")
  cancel(@Param("id") id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.bookings.cancel(id, user);
  }
}

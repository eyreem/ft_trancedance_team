import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from "@nestjs/common";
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
import { SessionGuard } from "../auth/session.guard.js";
import { AccountStatusGuard } from "../auth/account-status.guard.js";
import { RolesGuard } from "../auth/roles.guard.js";
import { CurrentUser, Roles } from "../auth/auth.decorators.js";
import type { AuthenticatedUser } from "../auth/authorization.types.js";
import { BookingsService } from "./bookings.service.js";
import {
  BookingQueryDto,
  CreateBookingDto,
  BookingUsageQueryDto,
  BookingLimitsDto,
} from "./dto/booking.dto.js";
import {
  BookingPolicyDto,
  BookingUsageDto,
  BookingListResponseDto,
  BookingResponseDto,
  BookingWithRoomResponseDto,
} from "./dto/booking-response.dto.js";

@ApiTags("bookings")
@ApiCookieAuth()
@Controller("bookings")
@UseGuards(SessionGuard, AccountStatusGuard, RolesGuard)
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Post()
  @Roles("STUDENT")
  @ApiCreatedResponse({ type: BookingResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorDto })
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  @ApiForbiddenResponse({ type: ApiErrorDto })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  @ApiConflictResponse({ type: ApiErrorDto })
  create(
    @Body() dto: CreateBookingDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.bookings.create(dto, user);
  }

  @Get("policy")
  @ApiOkResponse({ type: BookingPolicyDto })
  policy() {
    return this.bookings.policy();
  }

  @Put("limits")
  @Roles("ADMIN")
  @ApiOkResponse({ type: BookingPolicyDto })
  @ApiBadRequestResponse({ type: ApiErrorDto })
  @ApiForbiddenResponse({ type: ApiErrorDto })
  updateLimits(@Body() dto: BookingLimitsDto) {
    return this.bookings.updateLimits(dto);
  }

  @Get("usage")
  @ApiOkResponse({ type: BookingUsageDto })
  usage(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: BookingUsageQueryDto,
  ) {
    return this.bookings.usage(user, query.userId);
  }

  @Get()
  @ApiOkResponse({ type: BookingListResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorDto })
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  @ApiForbiddenResponse({ type: ApiErrorDto })
  list(
    @Query() query: BookingQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.bookings.list(query, user);
  }

  @Get(":id")
  @ApiOkResponse({ type: BookingWithRoomResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  get(@Param("id") id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.bookings.get(id, user);
  }

  @Patch(":id/cancel")
  @ApiOkResponse({ type: BookingResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  @ApiConflictResponse({ type: ApiErrorDto })
  cancel(@Param("id") id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.bookings.cancel(id, user);
  }
}

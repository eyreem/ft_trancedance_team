import {
  Body,
  Controller,
  HttpCode,
  Post,
  Get,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import type { Request, Response } from "express";
import {
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiUnauthorizedResponse,
  ApiTooManyRequestsResponse,
  ApiTags,
  getSchemaPath,
} from "@nestjs/swagger";
import { ApiErrorDto } from "../common/errors/api-error.dto.js";
import { UserResponseDto } from "../common/errors/user-response.dto.js";
import { LoginDto } from "./dto/login.dto.js";
import { RegisterDto } from "./dto/register.dto.js";
import {
  AuthService,
  SESSION_COOKIE_NAME,
  SESSION_TTL_MS,
} from "./auth.service.js";
import { CurrentUser, Roles } from "./decorators.js";
import { AccountStatusGuard } from "./account-status.guard.js";
import { RolesGuard } from "./roles.guard.js";
import { SessionGuard } from "./session.guard.js";
import type { AuthenticatedUser } from "./authorization.types.js";
import { AppException } from "../common/errors/app.exception.js";

@ApiTags("auth")
@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post("register")
  @HttpCode(201)
  @ApiOperation({
    summary: "Register a student account",
    description:
      "Creates a pending student account after validating and hashing the password.",
  })
  @ApiCreatedResponse({ type: UserResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorDto })
  @ApiConflictResponse({ type: ApiErrorDto })
  register(@Body() dto: RegisterDto): Promise<UserResponseDto> {
    return this.authService.register(dto);
  }

  @Post("login")
  @HttpCode(200)
  @ApiOperation({
    summary: "Log in and create a secure session",
  })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorDto })
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  @ApiForbiddenResponse({ type: ApiErrorDto })
  @ApiTooManyRequestsResponse({ type: ApiErrorDto })
  async login(
    @Body() dto: LoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<UserResponseDto> {
    const result = await this.authService.login(
      dto,
      request.ip ?? "unknown",
      this.readOptionalSessionToken(request),
    );
    this.setSessionCookie(response, result.token);
    return result.user;
  }

  @Get("session")
  @ApiOperation({ summary: "Check the session without rejecting guests" })
  @ApiOkResponse({ schema: {
    type: "object",
    required: ["user"],
    properties: { user: { nullable: true, allOf: [{ $ref: getSchemaPath(UserResponseDto) }] } },
  } })
  async session(@Req() request: Request): Promise<{ user: UserResponseDto | null }> {
    const token = this.readOptionalSessionToken(request);
    if (!token) return { user: null };
    try {
      return { user: await this.authService.findUserBySessionToken(token) };
    } catch (error) {
      if (error instanceof AppException && error.getStatus() === 401) return { user: null };
      throw error;
    }
  }

  @Get("me")
  @UseGuards(SessionGuard)
  @ApiCookieAuth()
  @ApiOperation({ summary: "Get the user for the current session" })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  me(@CurrentUser() user: AuthenticatedUser): UserResponseDto {
    return this.authService.toUserResponse(user);
  }

  @Get("student-area")
  @UseGuards(SessionGuard, AccountStatusGuard, RolesGuard)
  @ApiCookieAuth()
  @Roles("STUDENT")
  @ApiOperation({ summary: "Example approved student operation" })
  @ApiOkResponse({ schema: { example: { allowed: true } } })
  studentArea(): { allowed: true } {
    return { allowed: true };
  }

  @Get("admin-area")
  @UseGuards(SessionGuard, AccountStatusGuard, RolesGuard)
  @ApiCookieAuth()
  @Roles("ADMIN")
  @ApiOperation({ summary: "Example approved admin operation" })
  @ApiOkResponse({ schema: { example: { allowed: true } } })
  adminArea(): { allowed: true } {
    return { allowed: true };
  }

  @Post("logout")
  @HttpCode(200)
  @ApiOperation({ summary: "Invalidate the current session" })
  @ApiOkResponse({ schema: { example: { success: true } } })
  logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ success: true }> {
    const token = this.readOptionalSessionToken(request);
    return this.authService.logout(token).then(() => {
      response.clearCookie(SESSION_COOKIE_NAME, this.cookieOptions());
      return { success: true };
    });
  }

  private setSessionCookie(response: Response, token: string): void {
    response.cookie(SESSION_COOKIE_NAME, token, {
      ...this.cookieOptions(),
      maxAge: SESSION_TTL_MS,
    });
  }

  private cookieOptions() {
    return {
      httpOnly: true,
      secure:
        process.env.NODE_ENV === "production" ||
        process.env.SESSION_COOKIE_SECURE === "true" ||
        (process.env.SESSION_COOKIE_SECURE !== "false" &&
          process.env.FRONTEND_ORIGIN?.startsWith("https://") === true),
      sameSite: "lax" as const,
      path: "/",
    };
  }

  private readOptionalSessionToken(request: Request): string | undefined {
    const cookieHeader = request.headers.cookie;
    if (!cookieHeader) {
      return undefined;
    }

    const cookie = cookieHeader
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${SESSION_COOKIE_NAME}=`));
    return cookie?.slice(SESSION_COOKIE_NAME.length + 1);
  }
}

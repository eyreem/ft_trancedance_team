import {
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Body,
  HttpCode,
  UseGuards,
} from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { ApiErrorDto } from "../common/errors/api-error.dto.js";
import { AccountStatusGuard } from "../auth/account-status.guard.js";
import { RolesGuard } from "../auth/roles.guard.js";
import { Roles } from "../auth/decorators.js";
import { SessionGuard } from "../auth/session.guard.js";
import { ApiKeysService, type ApiKeyMetadata } from "./api-keys.service.js";
import { CreateApiKeyDto } from "./dto/create-api-key.dto.js";
import { CurrentUser } from "../auth/decorators.js";
import type { AuthenticatedUser } from "../auth/authorization.types.js";

@ApiTags("api-keys")
@Controller("admin/api-keys")
@UseGuards(SessionGuard, AccountStatusGuard, RolesGuard)
@ApiCookieAuth()
@ApiUnauthorizedResponse({ type: ApiErrorDto })
@ApiForbiddenResponse({ type: ApiErrorDto })
@Roles("ADMIN")
export class ApiKeysController {
  constructor(private readonly apiKeysService: ApiKeysService) {}

  @Post()
  @HttpCode(201)
  @ApiOperation({ summary: "Create a scoped public API key" })
  @ApiCreatedResponse({
    schema: {
      example: {
        name: "Campus integration",
        scopes: ["rooms:read"],
        userId: null,
        key: "tk_live_once",
      },
    },
  })
  @ApiBadRequestResponse({ type: ApiErrorDto })
  create(
    @Body() dto: CreateApiKeyDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<ApiKeyMetadata & { key: string }> {
    return this.apiKeysService.create(dto, actor.id);
  }

  @Get()
  @ApiOperation({ summary: "List API key metadata" })
  @ApiOkResponse({ schema: { example: { keys: [] } } })
  list(): Promise<{ keys: ApiKeyMetadata[] }> {
    return this.apiKeysService.list();
  }

  @Delete(":id")
  @ApiOperation({ summary: "Revoke an API key" })
  @ApiOkResponse({
    schema: { example: { revokedAt: "2026-11-12T10:00:00.000Z" } },
  })
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  @ApiForbiddenResponse({ type: ApiErrorDto })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  revoke(
    @Param("id") id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<ApiKeyMetadata> {
    return this.apiKeysService.revoke(id, actor.id);
  }
}

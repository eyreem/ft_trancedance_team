import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { ApiErrorDto } from "../common/errors/api-error.dto.js";
import { UserResponseDto } from "../common/errors/user-response.dto.js";
import { AccountStatusGuard } from "./account-status.guard.js";
import { AuthService } from "./auth.service.js";
import { CurrentUser, Roles } from "./decorators.js";
import { UpdateAccountStatusDto } from "./dto/update-account-status.dto.js";
import { AccountStatusActionResponseDto } from "./dto/account-status-action-response.dto.js";
import { CreateAdminUserDto } from "./dto/create-admin-user.dto.js";
import { UpdateAdminUserDto } from "./dto/update-admin-user.dto.js";
import { UserListResponseDto } from "./dto/user-list-response.dto.js";
import { UpdateRoleDto } from "./dto/update-role.dto.js";
import { PageQueryDto } from "../rooms/room-query.dto.js";
import type { AuthenticatedUser } from "./authorization.types.js";
import type { Request } from "express";
import { RolesGuard } from "./roles.guard.js";
import { SessionGuard } from "./session.guard.js";

@ApiTags("admin")
@Controller("admin/users")
@UseGuards(SessionGuard, AccountStatusGuard, RolesGuard)
@ApiCookieAuth()
@ApiUnauthorizedResponse({ type: ApiErrorDto })
@ApiForbiddenResponse({ type: ApiErrorDto })
@Roles("ADMIN")
export class AdminController {
  constructor(private readonly authService: AuthService) {}

  @Post()
  @HttpCode(201)
  @ApiOperation({ summary: "Create an approved user account" })
  @ApiCreatedResponse({ type: UserResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorDto })
  @ApiConflictResponse({ type: ApiErrorDto })
  create(
    @Body() dto: CreateAdminUserDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<UserResponseDto> {
    return this.authService.createAdminUser(dto, actor.id);
  }

  @Get()
  @ApiOperation({ summary: "List user accounts" })
  @ApiOkResponse({ type: UserListResponseDto })
  list(
    @Query() query: PageQueryDto,
    @Req() request: Request,
  ): Promise<UserListResponseDto> {
    const paginated = "page" in request.query || "pageSize" in request.query;
    return this.authService.listUsers(paginated ? query : undefined);
  }

  @Patch(":id/approve")
  @ApiOperation({ summary: "Approve a pending or rejected user account" })
  @ApiOkResponse({ type: AccountStatusActionResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  @ApiForbiddenResponse({ type: ApiErrorDto })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  @ApiConflictResponse({ type: ApiErrorDto })
  approve(
    @Param("id") userId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<AccountStatusActionResponseDto> {
    return this.authService.approveAccount(userId, actor.id);
  }

  @Patch(":id/reject")
  @ApiOperation({ summary: "Reject a pending user account" })
  @ApiOkResponse({ type: AccountStatusActionResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  @ApiForbiddenResponse({ type: ApiErrorDto })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  @ApiConflictResponse({ type: ApiErrorDto })
  reject(
    @Param("id") userId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<AccountStatusActionResponseDto> {
    return this.authService.rejectAccount(userId, actor.id);
  }

  @Patch(":id/suspend")
  @ApiOperation({ summary: "Suspend an approved user account" })
  @ApiOkResponse({ type: AccountStatusActionResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  @ApiForbiddenResponse({ type: ApiErrorDto })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  @ApiConflictResponse({ type: ApiErrorDto })
  suspend(
    @Param("id") userId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<AccountStatusActionResponseDto> {
    return this.authService.suspendAccount(userId, actor.id);
  }

  @Patch(":id/reactivate")
  @ApiOperation({ summary: "Reactivate a suspended user account" })
  @ApiOkResponse({ type: AccountStatusActionResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  @ApiForbiddenResponse({ type: ApiErrorDto })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  @ApiConflictResponse({ type: ApiErrorDto })
  reactivate(
    @Param("id") userId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<AccountStatusActionResponseDto> {
    return this.authService.reactivateAccount(userId, actor.id);
  }

  @Patch(":id")
  @ApiOperation({ summary: "Edit a user account" })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorDto })
  @ApiConflictResponse({ type: ApiErrorDto })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  update(
    @Param("id") userId: string,
    @Body() dto: UpdateAdminUserDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<UserResponseDto> {
    return this.authService.updateAdminUser(userId, dto, actor.id);
  }

  @Patch(":id/role")
  @ApiOperation({ summary: "Change a user role" })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorDto })
  @ApiConflictResponse({ type: ApiErrorDto })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  updateRole(
    @Param("id") userId: string,
    @Body() dto: UpdateRoleDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<UserResponseDto> {
    return this.authService.updateUserRole(userId, dto.role, actor.id);
  }

  @Delete(":id")
  @ApiConflictResponse({
    type: ApiErrorDto,
    description:
      "Wait for a running booking to finish before deleting the account.",
  })
  @ApiOperation({ summary: "Delete a user account and revoke its sessions" })
  @ApiOkResponse({
    schema: { example: { message: "User deleted successfully" } },
  })
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  @ApiForbiddenResponse({ type: ApiErrorDto })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  delete(
    @Param("id") userId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<{ message: string }> {
    return this.authService.deleteUser(userId, actor.id);
  }

  @Patch(":id/status")
  @ApiOperation({
    summary: "Approve, reject, suspend or reactivate a user account",
  })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorDto })
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  @ApiForbiddenResponse({ type: ApiErrorDto })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  updateStatus(
    @Param("id") userId: string,
    @Body() dto: UpdateAccountStatusDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<UserResponseDto> {
    return this.authService.updateAccountStatus(userId, dto.status, actor.id);
  }
}

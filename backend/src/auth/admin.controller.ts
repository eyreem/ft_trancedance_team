import {
  Body,
  Controller,
  Param,
  Patch,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ApiErrorDto } from '../common/errors/api-error.dto.js';
import { UserResponseDto } from '../common/errors/user-response.dto.js';
import { AccountStatusGuard } from './account-status.guard.js';
import { AuthService } from './auth.service.js';
import { Roles } from './decorators.js';
import { UpdateAccountStatusDto } from './dto/update-account-status.dto.js';
import { AccountStatusActionResponseDto } from './dto/account-status-action-response.dto.js';
import { CurrentUser } from './decorators.js';
import type { AuthenticatedUser } from './authorization.types.js';
import { RolesGuard } from './roles.guard.js';
import { SessionGuard } from './session.guard.js';

@ApiTags('admin')
@Controller('admin/users')
@UseGuards(SessionGuard, AccountStatusGuard, RolesGuard)
@Roles('ADMIN')
export class AdminController {
  constructor(private readonly authService: AuthService) {}

  @Patch(':id/approve')
  @ApiOperation({ summary: 'Approve a pending user account' })
  @ApiOkResponse({ type: AccountStatusActionResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  @ApiForbiddenResponse({ type: ApiErrorDto })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  @ApiConflictResponse({ type: ApiErrorDto })
  approve(
    @Param('id') userId: string,
  ): Promise<AccountStatusActionResponseDto> {
    return this.authService.approveAccount(userId);
  }

  @Patch(':id/reject')
  @ApiOperation({ summary: 'Reject a pending user account' })
  @ApiOkResponse({ type: AccountStatusActionResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  @ApiForbiddenResponse({ type: ApiErrorDto })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  @ApiConflictResponse({ type: ApiErrorDto })
  reject(
    @Param('id') userId: string,
  ): Promise<AccountStatusActionResponseDto> {
    return this.authService.rejectAccount(userId);
  }

  @Patch(':id/suspend')
  @ApiOperation({ summary: 'Suspend an approved user account' })
  @ApiOkResponse({ type: AccountStatusActionResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  @ApiForbiddenResponse({ type: ApiErrorDto })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  @ApiConflictResponse({ type: ApiErrorDto })
  suspend(
    @Param('id') userId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<AccountStatusActionResponseDto> {
    return this.authService.suspendAccount(userId, actor.id);
  }

  @Patch(':id/reactivate')
  @ApiOperation({ summary: 'Reactivate a suspended user account' })
  @ApiOkResponse({ type: AccountStatusActionResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  @ApiForbiddenResponse({ type: ApiErrorDto })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  @ApiConflictResponse({ type: ApiErrorDto })
  reactivate(
    @Param('id') userId: string,
  ): Promise<AccountStatusActionResponseDto> {
    return this.authService.reactivateAccount(userId);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Approve, reject, or suspend a user account' })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorDto })
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  @ApiForbiddenResponse({ type: ApiErrorDto })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  updateStatus(
    @Param('id') userId: string,
    @Body() dto: UpdateAccountStatusDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<UserResponseDto> {
    return this.authService.updateAccountStatus(userId, dto.status, actor.id);
  }
}

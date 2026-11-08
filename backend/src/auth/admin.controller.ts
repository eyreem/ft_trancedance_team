import {
  Body,
  Controller,
  Param,
  Patch,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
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
import { RolesGuard } from './roles.guard.js';
import { SessionGuard } from './session.guard.js';

@ApiTags('admin')
@Controller('admin/users')
@UseGuards(SessionGuard, AccountStatusGuard, RolesGuard)
@Roles('ADMIN')
export class AdminController {
  constructor(private readonly authService: AuthService) {}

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
  ): Promise<UserResponseDto> {
    return this.authService.updateAccountStatus(userId, dto.status);
  }
}

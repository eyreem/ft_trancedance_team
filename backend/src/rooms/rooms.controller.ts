import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AccountStatusGuard } from '../auth/account-status.guard.js';
import { CurrentUser } from '../auth/decorators.js';
import { SessionGuard } from '../auth/session.guard.js';
import type { AuthenticatedUser } from '../auth/authorization.types.js';
import { AppException } from '../common/errors/app.exception.js';
import { ErrorCode } from '../common/errors/error-codes.js';
import { PrismaService } from '../prisma.service.js';

@ApiTags('rooms')
@Controller('rooms')
@UseGuards(SessionGuard, AccountStatusGuard)
export class RoomsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.prisma.room.findMany({
      where: user.role === 'ADMIN' ? {} : { active: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }

  @Get(':id')
  async details(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    const room = await this.prisma.room.findUnique({ where: { id } });
    if (!room || (!room.active && user.role !== 'ADMIN')) {
      throw new AppException(404, ErrorCode.NOT_FOUND, 'Room not found');
    }

    return room;
  }
}

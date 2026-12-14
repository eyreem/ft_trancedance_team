import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../prisma.service.js';
import { SkipIpRateLimit } from '../shared/rate-limiting/ip-rate-limit.guard.js';

@Controller()
export class HealthController {
  private databaseCheck?: Promise<unknown>;
  private reservationCheck?: Promise<unknown>;

  constructor(private readonly prisma: PrismaService) {}

  @Get('health')
  @SkipIpRateLimit()
  health() {
    return {
      status: 'ok',
      service: 'backend',
    };
  }


  @Get(['ready', 'health/ready'])
  @SkipIpRateLimit()
  async check() {
    this.databaseCheck ??= this.prisma.$queryRaw`SELECT 1`.finally(() => {
      this.databaseCheck = undefined;
    });
    await this.withDeadline(this.databaseCheck, 'Database unavailable');
    return { status: 'ready', database: 'connected' };
  }

  @Get('health/reservations')
  @SkipIpRateLimit()
  async checkReservations() {
    this.reservationCheck ??= this.prisma.booking.findFirst({
      select: { id: true, status: true },
    }).finally(() => {
      this.reservationCheck = undefined;
    });
    await this.withDeadline(this.reservationCheck, 'Service unavailable');
    return { status: 'ok' };
  }

  private async withDeadline(check: Promise<unknown>, message: string) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        check,
        new Promise<never>((_, reject) => {
          timer = setTimeout(reject, 2_000);
        }),
      ]);
    } catch {
      throw new ServiceUnavailableException(message);
    } finally {
      clearTimeout(timer);
    }
  }
} 

import { Global, Module } from '@nestjs/common';
import { RateLimitBucketService } from './shared/rate-limiting/rate-limit-bucket.service.js';
import { PrismaService } from './prisma.service.js';

@Global()
@Module({
  providers: [PrismaService, RateLimitBucketService],
  exports: [PrismaService, RateLimitBucketService],
})
export class PrismaModule {}

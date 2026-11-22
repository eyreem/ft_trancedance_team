import { Test } from '@nestjs/testing';
import { SwaggerModule } from '@nestjs/swagger';
import { ApiKeysService } from '../api-keys/api-keys.service.js';
import { ApiKeyRateLimitService } from '../api-keys/rate-limit.service.js';
import { BookingsService } from '../bookings/bookings.service.js';
import { PublicApiController } from './public-api.controller.js';
import { RoomsService } from '../rooms/rooms.service.js';
import { createSwaggerConfig } from '../app.setup.js';

describe('Public API OpenAPI query parameters', () => {
  it('documents pagination as numeric parameters for bookings and room search', async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [PublicApiController],
      providers: [
        {
          provide: ApiKeysService,
          useValue: { authenticate: async () => ({ id: 'key-id', scopes: [] }) },
        },
        {
          provide: ApiKeyRateLimitService,
          useValue: { consume: () => ({ limit: 100, remaining: 99, retryAfterSeconds: 60, exceeded: false }) },
        },
        { provide: RoomsService, useValue: {} },
        { provide: BookingsService, useValue: {} },
      ],
    }).compile();
    const app = moduleRef.createNestApplication();
    const previousNodeEnv = process.env.NODE_ENV;
    const previousSwaggerServerUrl = process.env.SWAGGER_SERVER_URL;

    try {
      process.env.NODE_ENV = 'production';
      process.env.SWAGGER_SERVER_URL = '/campus-api';
      await app.init();
      const document = SwaggerModule.createDocument(app, createSwaggerConfig());
      const bookingParameters = document.paths['/api/public/bookings']?.get
        ?.parameters as Array<{ name: string; schema?: { type?: string } }>;
      const roomParameters = document.paths['/api/public/rooms/search']?.get
        ?.parameters as Array<{ name: string; schema?: { type?: string } }>;

      expect(document.servers?.[0]?.url).toBe('/campus-api');
      expect(bookingParameters).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ name: 'page', schema: expect.objectContaining({ type: 'number' }) }),
          expect.objectContaining({ name: 'pageSize', schema: expect.objectContaining({ type: 'number' }) }),
        ]),
      );
      expect(roomParameters).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ name: 'page', schema: expect.objectContaining({ type: 'number' }) }),
          expect.objectContaining({ name: 'pageSize', schema: expect.objectContaining({ type: 'number' }) }),
        ]),
      );
    } finally {
      await app.close();
      if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = previousNodeEnv;
      if (previousSwaggerServerUrl === undefined) delete process.env.SWAGGER_SERVER_URL;
      else process.env.SWAGGER_SERVER_URL = previousSwaggerServerUrl;
    }
  }, 30_000);
});

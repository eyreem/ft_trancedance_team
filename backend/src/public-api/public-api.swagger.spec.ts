import { Test } from "@nestjs/testing";
import { SwaggerModule } from "@nestjs/swagger";
import { ApiKeysService } from "../api-keys/api-keys.service.js";
import { ApiKeyRateLimitService } from "../api-keys/rate-limit.service.js";
import { BookingReviewService } from "../bookings/booking-review.service.js";
import { BookingsService } from "../bookings/bookings.service.js";
import { PublicApiController } from "./public-api.controller.js";
import { RoomsService } from "../rooms/rooms.service.js";
import { createSwaggerConfig } from "../app.setup.js";
import { BookingsController } from "../bookings/bookings.controller.js";
import { RoomsController } from "../rooms/rooms.controller.js";
import { RoomTransferService } from "../rooms/room-transfer.service.js";
import { SessionGuard } from "../auth/session.guard.js";
import { AccountStatusGuard } from "../auth/account-status.guard.js";
import { RolesGuard } from "../auth/roles.guard.js";
import { AuthService } from "../auth/auth.service.js";
import { AuthController } from "../auth/auth.controller.js";
import { AdminController } from "../auth/admin.controller.js";

describe("Public API OpenAPI query parameters", () => {
  it("documents pagination as numeric parameters for bookings and room search", async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [
        PublicApiController,
        BookingsController,
        RoomsController,
        AuthController,
        AdminController,
      ],
      providers: [
        {
          provide: ApiKeysService,
          useValue: {
            authenticate: async () => ({ id: "key-id", scopes: [] }),
          },
        },
        {
          provide: ApiKeyRateLimitService,
          useValue: {
            consume: () => ({
              limit: 100,
              remaining: 99,
              retryAfterSeconds: 60,
              exceeded: false,
            }),
          },
        },
        { provide: RoomsService, useValue: {} },
        { provide: BookingsService, useValue: {} },
        { provide: BookingReviewService, useValue: {} },
        { provide: RoomTransferService, useValue: {} },
        { provide: SessionGuard, useValue: { canActivate: () => true } },
        { provide: AuthService, useValue: {} },
        { provide: AccountStatusGuard, useValue: { canActivate: () => true } },
        { provide: RolesGuard, useValue: { canActivate: () => true } },
      ],
    }).compile();
    const app = moduleRef.createNestApplication();
    const previousNodeEnv = process.env.NODE_ENV;
    const previousSwaggerServerUrl = process.env.SWAGGER_SERVER_URL;

    try {
      process.env.NODE_ENV = "production";
      delete process.env.SWAGGER_SERVER_URL;
      await app.init();
      const document = SwaggerModule.createDocument(app, createSwaggerConfig());
      const bookingParameters = document.paths["/api/public/bookings"]?.get
        ?.parameters as Array<{ name: string; schema?: { type?: string } }>;
      const roomParameters = document.paths["/api/public/rooms/search"]?.get
        ?.parameters as Array<{ name: string; schema?: { type?: string } }>;
      const campusBookingParameters = document.paths["/bookings"]?.get
        ?.parameters as Array<{ name: string; schema?: { type?: string } }>;
      const campusRoomParameters = document.paths["/rooms/search"]?.get
        ?.parameters as Array<{ name: string; schema?: { type?: string } }>;

      expect(document.servers?.[0]?.url).toBe("/campus-api");
      expect(document.paths["/bookings"]?.post?.responses["201"]).toBeDefined();
      expect(document.paths["/bookings"]?.get?.responses["200"]).toBeDefined();
      expect(
        document.paths["/rooms/search"]?.get?.responses["200"],
      ).toBeDefined();
      expect(
        document.paths["/api/public/rooms"]?.post?.responses["201"],
      ).toBeDefined();
      expect(
        document.paths["/api/public/rooms/{id}"]?.patch?.responses["200"],
      ).toBeDefined();
      expect(document.components?.schemas?.UserResponseDto).toMatchObject({
        properties: { role: { enum: ["STUDENT", "ADMIN"] } },
      });
      expect(bookingParameters).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            name: "page",
            schema: expect.objectContaining({ type: "number" }),
          }),
          expect.objectContaining({
            name: "pageSize",
            schema: expect.objectContaining({ type: "number" }),
          }),
        ]),
      );
      expect(roomParameters).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            name: "page",
            schema: expect.objectContaining({ type: "number" }),
          }),
          expect.objectContaining({
            name: "pageSize",
            schema: expect.objectContaining({ type: "number" }),
          }),
        ]),
      );
      for (const parameters of [
        campusBookingParameters,
        campusRoomParameters,
      ]) {
        expect(parameters).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              name: "page",
              schema: expect.objectContaining({ type: "number" }),
            }),
            expect.objectContaining({
              name: "pageSize",
              schema: expect.objectContaining({ type: "number" }),
            }),
          ]),
        );
      }
    } finally {
      await app.close();
      if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = previousNodeEnv;
      if (previousSwaggerServerUrl === undefined)
        delete process.env.SWAGGER_SERVER_URL;
      else process.env.SWAGGER_SERVER_URL = previousSwaggerServerUrl;
    }
  }, 30_000);
});

import { createHash } from "node:crypto";
import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { CreateApiKeyDto } from "./dto/create-api-key.dto.js";
import { ApiKeysService } from "./api-keys.service.js";

describe("ApiKeysService security", () => {
  const rawKey = "tk_live_test-key";
  const baseKey = {
    id: "key-id",
    name: "Test",
    keyHash: createHash("sha256").update(rawKey).digest("hex"),
    scopes: ["rooms:read"],
    userId: null,
    createdAt: new Date(),
    expiresAt: null,
    revokedAt: null,
    lastUsedAt: null,
  };

  function serviceFor(key: Record<string, unknown> | null) {
    const prisma = {
      apiKey: {
        findUnique: async () => key,
        update: async () => key,
      },
    } as never;
    return new ApiKeysService(prisma, {} as never);
  }

  it("rejects missing, malformed, revoked, and expired keys", async () => {
    await expect(
      serviceFor(baseKey).authenticate("", []),
    ).rejects.toMatchObject({
      status: 401,
      code: "API_KEY_INVALID",
    });
    await expect(
      serviceFor(null).authenticate(rawKey, []),
    ).rejects.toMatchObject({
      status: 401,
      code: "API_KEY_INVALID",
    });
    await expect(
      serviceFor({ ...baseKey, revokedAt: new Date() }).authenticate(
        rawKey,
        [],
      ),
    ).rejects.toMatchObject({ status: 401, code: "API_KEY_INVALID" });
    await expect(
      serviceFor({
        ...baseKey,
        expiresAt: new Date(Date.now() - 1),
      }).authenticate(rawKey, []),
    ).rejects.toMatchObject({ status: 401, code: "API_KEY_INVALID" });
  });

  it("enforces scopes while accepting the correct scope", async () => {
    await expect(
      serviceFor(baseKey).authenticate(rawKey, ["rooms:write"]),
    ).rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });
    await expect(
      serviceFor(baseKey).authenticate(rawKey, ["rooms:read"]),
    ).resolves.toMatchObject({
      id: "key-id",
      scopes: ["rooms:read"],
    });
  });
  it("accepts only room scopes when creating a key", async () => {
    const valid = plainToInstance(CreateApiKeyDto, { name: "Rooms", scopes: ["rooms:read", "rooms:write"] });
    expect(await validate(valid)).toEqual([]);
    const invalid = plainToInstance(CreateApiKeyDto, { name: "Bookings", scopes: ["bookings:write"] });
    expect(await validate(invalid)).toEqual(expect.arrayContaining([expect.objectContaining({ property: "scopes" })]));
  });

});

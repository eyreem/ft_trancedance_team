import { Reflector } from "@nestjs/core";
import { ApiKeyGuard } from "./api-key.guard.js";

function contextFor() {
  const headers: Record<string, string> = {};
  const request: {
    headers: { authorization: string };
    apiKey?: string;
  } = { headers: { authorization: "Bearer tk_live_test" } };
  const response = {
    setHeader: (name: string, value: string | number) => {
      headers[name] = String(value);
    },
  };
  return {
    context: {
      switchToHttp: () => ({
        getRequest: () => request,
        getResponse: () => response,
      }),
      getHandler: () => undefined,
      getClass: () => undefined,
    } as never,
    headers,
    request,
  };
}

describe("ApiKeyGuard", () => {
  it("authenticates, scopes, and publishes rate-limit headers", async () => {
    const { context, headers, request } = contextFor();
    const guard = new ApiKeyGuard(
      { getAllAndOverride: () => ["rooms:read"] } as unknown as Reflector,
      {
        authenticate: async (key: string, scopes: string[]) => {
          expect(key).toBe("tk_live_test");
          expect(scopes).toEqual(["rooms:read"]);
          return { id: "key-a" } as never;
        },
      } as never,
      {
        consume: () => ({
          limit: 5,
          remaining: 4,
          retryAfterSeconds: 60,
          exceeded: false,
        }),
      } as never,
    );

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.apiKey).toBe("key-a");
    expect(headers).toEqual({
      "X-RateLimit-Limit": "5",
      "X-RateLimit-Remaining": "4",
      "Retry-After": "60",
    });
  });

  it("returns a structured 429 when the client is over its limit", async () => {
    const { context } = contextFor();
    const guard = new ApiKeyGuard(
      { getAllAndOverride: () => [] } as unknown as Reflector,
      { authenticate: async () => ({ id: "key-a" }) } as never,
      {
        consume: () => ({
          limit: 5,
          remaining: 0,
          retryAfterSeconds: 12,
          exceeded: true,
        }),
      } as never,
    );

    await expect(guard.canActivate(context)).rejects.toMatchObject({
      status: 429,
      code: "RATE_LIMIT_EXCEEDED",
      message: "Too many requests",
    });
  });
});

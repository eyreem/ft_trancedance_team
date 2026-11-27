export const API_KEY_SCOPES = [
  "rooms:read",
  "rooms:write",
  "bookings:read",
  "bookings:write",
] as const;

export type ApiKeyScope = (typeof API_KEY_SCOPES)[number];

export const API_KEY_SCOPES = [
  "rooms:read",
  "rooms:write",
] as const;

export type ApiKeyScope = (typeof API_KEY_SCOPES)[number];

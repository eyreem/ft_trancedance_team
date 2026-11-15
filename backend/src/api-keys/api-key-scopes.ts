export const API_KEY_SCOPES = [
  'bookings:read',
  'bookings:write',
  'analytics:read',
  'users:read',
  'notifications:read',
] as const;

export type ApiKeyScope = (typeof API_KEY_SCOPES)[number];

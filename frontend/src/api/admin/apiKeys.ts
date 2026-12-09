import { apiRequest } from './request';

export type ApiScope = 'rooms:read' | 'rooms:write';
export type ApiKey = {
  id: string;
  name: string;
  scopes: ApiScope[];
  expiresAt: string | null;
  lastUsedAt: string | null;
  revokedAt: string | null;
};

export const apiKeysPath = 'admin/api-keys';

export function createApiKey(values: { name: string; scopes: ApiScope[]; expiresAt: string }) {
  return apiRequest<ApiKey & { key: string }>(apiKeysPath, { method: 'POST', body: JSON.stringify(values) });
}

export const revokeApiKey = (id: string) => apiRequest(`${apiKeysPath}/${encodeURIComponent(id)}`, { method: 'DELETE' });

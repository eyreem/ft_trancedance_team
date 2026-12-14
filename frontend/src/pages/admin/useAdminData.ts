import { useContext } from 'react';
import { SessionContext } from '../../auth/Session';
import { apiRequest } from '../../api/admin/request';
import { useApiQuery } from '../../hooks/useApiQuery';

export function useAdminData<T>(path: string, load: (path: string, options: RequestInit) => Promise<T> = apiRequest<T>) {
  const revision = useContext(SessionContext)?.revision ?? 0;
  const result = useApiQuery<T>(path, load, revision);
  return {
    data: result.data,
    error: result.error?.message ?? '',
    loading: result.loading,
    isFirstLoad: result.loading && !result.data,
    reload: result.reload,
  };
}

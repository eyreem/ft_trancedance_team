import { useCallback, useEffect, useState } from 'react';
import { request } from '../api/http';

type QueryResult<T> = {
  path: string;
  version: number;
  refreshKey: number | string;
  data?: T;
  error?: Error;
};

export function useApiQuery<T>(
  path: string,
  load: (path: string, options: RequestInit) => Promise<T> = request,
  refreshKey: number | string = 0,
) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<QueryResult<T>>();
  const reload = useCallback(() => setVersion((value) => value + 1), []);

  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    load(path, { signal: controller.signal }).then(
      (data) => {
        if (!controller.signal.aborted) setResult({ path, version, refreshKey, data });
      },
      (error: Error) => {
        if (!controller.signal.aborted) setResult({ path, version, refreshKey, error });
      },
    );
    return () => controller.abort();
  }, [load, path, refreshKey, version]);

  let current: QueryResult<T> | undefined;
  if (path && result?.path === path) current = result;

  let loading = false;
  if (path) {
    loading = !current || current.version !== version || current.refreshKey !== refreshKey;
  }

  return {
    data: current?.data,
    error: loading ? undefined : current?.error,
    loading,
    reload,
  };
}

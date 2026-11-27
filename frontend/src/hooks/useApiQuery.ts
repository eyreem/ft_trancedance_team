import { useCallback, useEffect, useState } from 'react';
import { request } from '../api/http';

export function useApiQuery<T>(path: string, load: (path: string, options: RequestInit) => Promise<T> = request) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{ path: string; version: number; data?: T; error?: Error }>();
  const reload = useCallback(() => setVersion((value) => value + 1), []);

  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    load(path, { signal: controller.signal }).then(
      (data) => {
        if (!controller.signal.aborted) setResult({ path, version, data });
      },
      (error: Error) => {
        if (!controller.signal.aborted) setResult({ path, version, error });
      },
    );
    return () => controller.abort();
  }, [load, path, version]);

  const current = path && result?.path === path ? result : undefined;
  return {
    data: current ? current.data : undefined,
    error: current && current.version === version ? current.error : undefined,
    loading: Boolean(path) && (!current || current.version !== version),
    reload,
  };
}

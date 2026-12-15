'use client';

import { useState, useEffect, useRef, useCallback } from 'react';

const cache = new Map<string, { data: unknown; ts: number }>();

const DEFAULT_STALE_MS = 30_000; // 30s stale-while-revalidate

/**
 * Fetches data with in-memory cache. Returns cached data instantly on revisit,
 * then revalidates in background if stale.
 */
export function useCachedFetch<T>(
  url: string | null,
  opts?: { staleMs?: number; fallback?: T }
): { data: T | undefined; loading: boolean; error: string | null; refetch: () => void } {
  const staleMs = opts?.staleMs ?? DEFAULT_STALE_MS;
  const cached = url ? cache.get(url) : null;
  const hasFresh = cached && Date.now() - cached.ts < staleMs;

  const [data, setData] = useState<T | undefined>(
    cached ? (cached.data as T) : opts?.fallback
  );
  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  const doFetch = useCallback(
    async (showLoading: boolean) => {
      if (!url) return;
      if (showLoading) setLoading(true);
      try {
        const r = await fetch(url);
        if (!r.ok) throw new Error('Gagal memuat data');
        const json = await r.json().catch(() => null);
        if (json == null) throw new Error('Gagal memuat data');
        cache.set(url, { data: json, ts: Date.now() });
        if (mountedRef.current) {
          setData(json as T);
          setError(null);
        }
      } catch (e: unknown) {
        if (mountedRef.current) setError(e instanceof Error ? e.message : 'Fetch failed');
      } finally {
        if (mountedRef.current) setLoading(false);
      }
    },
    [url]
  );

  useEffect(() => {
    mountedRef.current = true;
    if (!url) return;

    if (hasFresh) {
      setData(cached!.data as T);
      setLoading(false);
    } else if (cached) {
      setData(cached.data as T);
      setLoading(false);
      doFetch(false); // background revalidate
    } else {
      doFetch(true);
    }

    return () => {
      mountedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  const refetch = useCallback(() => doFetch(true), [doFetch]);

  return { data, loading, error, refetch };
}

/**
 * Batch multiple URLs at once — returns data instantly if cached.
 */
export function useCachedFetchAll<T extends Record<string, unknown>>(
  urls: Record<keyof T, string | null>,
  opts?: { staleMs?: number }
): { data: Partial<T>; loading: boolean; error: string | null } {
  const staleMs = opts?.staleMs ?? DEFAULT_STALE_MS;
  const keys = Object.keys(urls) as (keyof T)[];
  const urlList = keys.map((k) => urls[k]);
  const cacheKey = urlList.join('|');

  const getInitial = (): Partial<T> => {
    const result: Partial<T> = {};
    for (const k of keys) {
      const u = urls[k];
      if (u) {
        const c = cache.get(u);
        if (c) (result as Record<string, unknown>)[k as string] = c.data;
      }
    }
    return result;
  };

  const [data, setData] = useState<Partial<T>>(getInitial);
  const allCached = keys.every((k) => {
    const u = urls[k];
    return !u || cache.has(u!);
  });
  const [loading, setLoading] = useState(!allCached);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;

    async function fetchAll() {
      const needsFetch: { key: keyof T; url: string }[] = [];
      for (const k of keys) {
        const u = urls[k];
        if (!u) continue;
        const c = cache.get(u);
        if (!c || Date.now() - c.ts >= staleMs) {
          needsFetch.push({ key: k, url: u });
        }
      }

      if (needsFetch.length === 0) {
        if (mountedRef.current) setLoading(false);
        return;
      }

      try {
        const results = await Promise.all(
          needsFetch.map(async ({ key, url }) => {
            const r = await fetch(url);
            if (!r.ok) throw new Error('Gagal memuat data');
            const json = await r.json().catch(() => null);
            if (json == null) throw new Error('Gagal memuat data');
            cache.set(url, { data: json, ts: Date.now() });
            return { key, json };
          })
        );

        if (mountedRef.current) {
          setData((prev) => {
            const next = { ...prev };
            for (const { key, json } of results) {
              (next as Record<string, unknown>)[key as string] = json;
            }
            return next;
          });
          setError(null);
        }
      } catch (e: unknown) {
        if (mountedRef.current) setError(e instanceof Error ? e.message : 'Fetch failed');
      } finally {
        if (mountedRef.current) setLoading(false);
      }
    }

    setData(getInitial());
    fetchAll();

    return () => {
      mountedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cacheKey]);

  return { data, loading, error };
}

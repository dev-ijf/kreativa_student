'use client';

import { useCachedFetch } from '@/hooks/useCachedFetch';

export function useLevelName(): string | null {
  const { data } = useCachedFetch<{ student?: { levelName?: string | null } }>('/api/profile');
  const name = data?.student?.levelName;
  return name && name.trim() ? name.trim() : null;
}

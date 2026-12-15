'use client';

import { useEffect } from 'react';
import { usePortalTheme } from '@/lib/portal-theme';

export function DynamicFavicon() {
  const { faviconUrl, portalTitle, loaded } = usePortalTheme();

  useEffect(() => {
    if (!loaded) return;

    document.title = portalTitle;

    const setFavicon = (rel: string, type?: string) => {
      const existing = document.querySelectorAll(`link[rel="${rel}"]`);
      existing.forEach((el) => el.remove());

      const link = document.createElement('link');
      link.rel = rel;
      link.href = faviconUrl;
      if (type) link.type = type;
      document.head.appendChild(link);
    };

    setFavicon('icon', 'image/png');
    setFavicon('shortcut icon', 'image/png');
    setFavicon('apple-touch-icon');
  }, [faviconUrl, portalTitle, loaded]);

  return null;
}

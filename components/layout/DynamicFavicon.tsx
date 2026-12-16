'use client';

import { useEffect } from 'react';
import { usePortalTheme } from '@/lib/portal-theme';

export function DynamicFavicon() {
  const { faviconUrl, portalTitle, tenant, loaded } = usePortalTheme();

  useEffect(() => {
    if (!loaded) return;

    document.title = portalTitle;

    const setFavicon = (href: string, rel: string, type?: string) => {
      const existing = document.querySelectorAll(`link[rel="${rel}"]`);
      existing.forEach((el) => el.remove());

      const link = document.createElement('link');
      link.rel = rel;
      link.href = href;
      if (type) link.type = type;
      document.head.appendChild(link);
    };

    const apply = (href: string) => {
      setFavicon(href, 'icon', 'image/png');
      setFavicon(href, 'shortcut icon', 'image/png');
      setFavicon(href, 'apple-touch-icon');
    };

    apply(faviconUrl);

    // <link> icons fail silently, so probe the file and fall back to the local copy
    const probe = new Image();
    probe.onerror = () => apply(`/brand/${tenant}/favicon.png`);
    probe.src = faviconUrl;
    return () => {
      probe.onerror = null;
    };
  }, [faviconUrl, portalTitle, tenant, loaded]);

  return null;
}

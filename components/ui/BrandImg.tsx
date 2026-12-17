'use client';

import React, { useCallback, useState } from 'react';
import { usePortalTheme } from '@/lib/portal-theme';

/**
 * School logo from the portal theme. The image host can refuse requests now and
 * then, so a copy in public/brand/ takes over when the remote file fails.
 */
export function BrandImg({
  variant,
  alt,
  className,
  style,
}: {
  variant: 'logo' | 'logo-negative' | 'favicon';
  alt: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const { logoUrl, secondaryLogoUrl, faviconUrl, tenant } = usePortalTheme();
  const remote = { logo: logoUrl, 'logo-negative': secondaryLogoUrl, favicon: faviconUrl }[variant];
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  // The server-rendered image may fail before hydration, when onError is not attached yet
  const checkFailed = useCallback(
    (img: HTMLImageElement | null) => {
      if (img?.complete && img.naturalWidth === 0) setFailedUrl(remote);
    },
    [remote]
  );

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={checkFailed}
      src={failedUrl === remote ? `/brand/${tenant}/${variant}.png` : remote}
      alt={alt}
      className={className}
      style={style}
      onError={() => setFailedUrl(remote)}
    />
  );
}

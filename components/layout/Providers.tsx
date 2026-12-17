'use client';

import React from 'react';
import { SessionProvider } from 'next-auth/react';
import { ThemeProvider } from '@/lib/theme';
import { PortalThemeProvider } from '@/lib/portal-theme';
import { DynamicFavicon } from '@/components/layout/DynamicFavicon';

interface ProvidersProps {
  initialLang: 'id' | 'en';
  portalTheme?: {
    tenant: 'kreativa' | 'talenta';
    logoUrl: string;
    secondaryLogoUrl: string;
    primaryColor: string;
    secondaryColor: string;
    faviconUrl: string;
    portalTitle: string;
    loginBgUrl: string;
    welcomeText: string;
  };
  children: React.ReactNode;
}

export function Providers({ portalTheme, initialLang, children }: ProvidersProps) {
  return (
    <SessionProvider>
      <ThemeProvider initialLang={initialLang} primaryColor={portalTheme?.primaryColor} secondaryColor={portalTheme?.secondaryColor}>
        <PortalThemeProvider initialTheme={portalTheme}>
          <DynamicFavicon />
          {children}
        </PortalThemeProvider>
      </ThemeProvider>
    </SessionProvider>
  );
}

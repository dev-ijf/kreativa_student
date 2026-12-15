'use client';

import React, { createContext, useContext } from 'react';

export interface PortalTheme {
  logoUrl: string;
  secondaryLogoUrl: string;
  primaryColor: string;
  secondaryColor: string;
  faviconUrl: string;
  portalTitle: string;
  loginBgUrl: string;
  welcomeText: string;
  loaded: boolean;
}

const DEFAULTS: PortalTheme = {
  logoUrl: 'https://wd3lgpnenu4vqgjs.public.blob.vercel-storage.com/portal-themes/logo/1780477108028-logo-KGS-normal.png',
  secondaryLogoUrl: 'https://wd3lgpnenu4vqgjs.public.blob.vercel-storage.com/portal-themes/secondary-logo/1784089484064-LOGO_KREATIVA_NEGATIF.png',
  primaryColor: '#ffffff',
  secondaryColor: '#5001b2',
  faviconUrl: 'https://wd3lgpnenu4vqgjs.public.blob.vercel-storage.com/portal-themes/favicon/1777264011805-1775014358706-ChatGPT_Image_Mar_13__2026__10_17_41_AM-removebg-preview_copy__1_.png',
  portalTitle: 'Kreativa Adaptive Learning',
  loginBgUrl: 'https://wd3lgpnenu4vqgjs.public.blob.vercel-storage.com/portal-themes/login-bg/1784110858350-KGS-066__1___1_.jpg',
  welcomeText: 'Welcome to Adaptive Learning Portal',
  loaded: true,
};

const PortalThemeContext = createContext<PortalTheme>(DEFAULTS);

export function usePortalTheme(): PortalTheme {
  return useContext(PortalThemeContext);
}

interface Props {
  initialTheme?: {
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

export function PortalThemeProvider({ initialTheme, children }: Props) {
  const theme: PortalTheme = initialTheme
    ? { ...initialTheme, loaded: true }
    : DEFAULTS;

  return (
    <PortalThemeContext.Provider value={theme}>
      {children}
    </PortalThemeContext.Provider>
  );
}

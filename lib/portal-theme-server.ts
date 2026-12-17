import { cookies } from 'next/headers';
import { query } from '@/lib/db';
import {
  isLocalhost,
  LOCAL_TENANT_COOKIE,
  LOCAL_TENANTS,
  parseLocalTenant,
  type LocalTenant,
} from '@/lib/local-tenant';

export interface ServerPortalTheme {
  tenant: LocalTenant;
  logoUrl: string;
  secondaryLogoUrl: string;
  primaryColor: string;
  secondaryColor: string;
  faviconUrl: string;
  portalTitle: string;
  loginBgUrl: string;
  welcomeText: string;
}

const DEFAULTS: Omit<ServerPortalTheme, 'tenant'> = {
  logoUrl: 'https://wd3lgpnenu4vqgjs.public.blob.vercel-storage.com/portal-themes/logo/1780477108028-logo-KGS-normal.png',
  secondaryLogoUrl: 'https://wd3lgpnenu4vqgjs.public.blob.vercel-storage.com/portal-themes/secondary-logo/1784089484064-LOGO_KREATIVA_NEGATIF.png',
  primaryColor: '#ffffff',
  secondaryColor: '#5001b2',
  faviconUrl: 'https://wd3lgpnenu4vqgjs.public.blob.vercel-storage.com/portal-themes/favicon/1777264011805-1775014358706-ChatGPT_Image_Mar_13__2026__10_17_41_AM-removebg-preview_copy__1_.png',
  portalTitle: 'Kreativa Student Portal',
  loginBgUrl: 'https://wd3lgpnenu4vqgjs.public.blob.vercel-storage.com/portal-themes/login-bg/1784110858350-KGS-066__1___1_.jpg',
  welcomeText: 'Welcome to Student Portal',
};

function extractDomainKey(host: string): string {
  const h = host.toLowerCase().trim().split(':')[0];
  // For local dev, use DEFAULT_TENANT_DOMAIN env or fall back to the Kreativa student portal
  if (!h || h === 'localhost' || h.startsWith('127.0.0.1') || h.startsWith('192.168.')) {
    return process.env.DEFAULT_TENANT_DOMAIN || LOCAL_TENANTS.kreativa.domain;
  }
  // Return the full host so the SQL can do an exact match
  return h;
}

async function fetchThemeRow(key: string): Promise<Omit<ServerPortalTheme, 'tenant'>> {
  try {
    const rows = await query<{
      logo_url: string | null;
      secondary_logo_url: string | null;
      primary_color: string | null;
      secondary_color: string | null;
      favicon_url: string | null;
      portal_title: string | null;
      login_bg_url: string | null;
      welcome_text: string | null;
    }>(
      `SELECT logo_url, secondary_logo_url, primary_color, secondary_color, favicon_url,
              portal_title, login_bg_url, welcome_text
       FROM core_portal_themes
       WHERE host_domain = $1
          OR $1 ILIKE '%' || host_domain || '%'
          OR host_domain ILIKE '%' || $1 || '%'
       ORDER BY CASE WHEN host_domain = $1 THEN 0 ELSE 1 END
       LIMIT 1`,
      [key]
    );

    if (rows.length > 0) {
      const row = rows[0];
      return {
        logoUrl: row.logo_url || DEFAULTS.logoUrl,
        secondaryLogoUrl: row.secondary_logo_url || row.logo_url || DEFAULTS.secondaryLogoUrl,
        primaryColor: row.primary_color || DEFAULTS.primaryColor,
        secondaryColor: row.secondary_color || DEFAULTS.secondaryColor,
        faviconUrl: row.favicon_url || DEFAULTS.faviconUrl,
        portalTitle: row.portal_title || DEFAULTS.portalTitle,
        loginBgUrl: row.login_bg_url || '',
        welcomeText: row.welcome_text || DEFAULTS.welcomeText,
      };
    }
  } catch (err) {
    console.error('[getPortalTheme] theme query error:', err);
  }
  return DEFAULTS;
}

async function fetchSettingsBgUrl(): Promise<string> {
  try {
    const rows = await query<{ setting_value: string | null }>(
      `SELECT setting_value FROM core_settings WHERE setting_key = 'login_bg_url' LIMIT 1`,
      []
    );
    return rows[0]?.setting_value || '';
  } catch {
    return '';
  }
}

/** Tenant shown on localhost (switch cookie, else the default domain); null on any other host. */
export async function getLocalTenant(host: string): Promise<LocalTenant | null> {
  if (!isLocalhost(host)) return null;
  const chosen = parseLocalTenant((await cookies()).get(LOCAL_TENANT_COOKIE)?.value);
  return chosen ?? (extractDomainKey(host).includes('talentajuara') ? 'talenta' : 'kreativa');
}

export async function getPortalTheme(host: string): Promise<ServerPortalTheme> {
  let key = extractDomainKey(host);
  if (isLocalhost(host)) {
    const chosen = parseLocalTenant((await cookies()).get(LOCAL_TENANT_COOKIE)?.value);
    if (chosen) key = LOCAL_TENANTS[chosen].domain;
  }

  // Run both queries independently so a failure in one doesn't block the other
  const [theme, settingsBgUrl] = await Promise.all([
    fetchThemeRow(key),
    fetchSettingsBgUrl(),
  ]);

  return {
    ...theme,
    tenant: key.includes('talentajuara') ? 'talenta' : 'kreativa',
    // Fixed browser title per school; overrides core_portal_themes.portal_title
    portalTitle: key.includes('talentajuara') ? 'Talenta One | Student' : 'Kreativa ONE | Student Portal',
    // core_portal_themes.login_bg_url is the primary source;
    // core_settings.login_bg_url is a global fallback for tenants without a theme row value
    loginBgUrl: theme.loginBgUrl || settingsBgUrl,
  };
}

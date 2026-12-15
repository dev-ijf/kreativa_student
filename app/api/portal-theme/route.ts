import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';

interface PortalThemeRow {
  logo_url: string | null;
  secondary_logo_url: string | null;
  primary_color: string | null;
  secondary_color: string | null;
  favicon_url: string | null;
  portal_title: string | null;
}

const DEFAULTS = {
  logoUrl: 'https://tguray8zidjbrs4r.public.blob.vercel-storage.com/logo/logo-ken-full.png',
  secondaryLogoUrl: 'https://tguray8zidjbrs4r.public.blob.vercel-storage.com/logo/logo-ken-full.png',
  primaryColor: '#6c34c1',
  secondaryColor: '#5001b2',
  faviconUrl: 'https://tguray8zidjbrs4r.public.blob.vercel-storage.com/logo/logo-ken-full.png',
  portalTitle: 'Kreativa — Adaptive Learning',
};

function normalizeHost(host: string): string {
  const h = host.toLowerCase().trim();
  if (!h || h === 'localhost' || h.startsWith('localhost:') || h.startsWith('127.0.0.1')) {
    return 'kreativaglobal';
  }
  if (h.includes('talentajuara')) return 'talentajuara';
  if (h.includes('kreativaglobal')) return 'kreativaglobal';
  return h;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const rawHost = searchParams.get('host') ?? '';
    const host = normalizeHost(rawHost);

    const rows = await query<PortalThemeRow>(
      `SELECT logo_url, secondary_logo_url, primary_color, secondary_color, favicon_url, portal_title
       FROM core_portal_themes
       WHERE $1 ILIKE '%' || host_domain || '%'
          OR host_domain ILIKE '%' || $1 || '%'
       LIMIT 1`,
      [host]
    );

    if (rows.length > 0) {
      const row = rows[0];
      return NextResponse.json({
        logoUrl: row.logo_url || DEFAULTS.logoUrl,
        secondaryLogoUrl: row.secondary_logo_url || row.logo_url || DEFAULTS.secondaryLogoUrl,
        primaryColor: row.primary_color || DEFAULTS.primaryColor,
        secondaryColor: row.secondary_color || DEFAULTS.secondaryColor,
        faviconUrl: row.favicon_url || DEFAULTS.faviconUrl,
        portalTitle: row.portal_title || DEFAULTS.portalTitle,
      });
    }

    return NextResponse.json(DEFAULTS);
  } catch (err) {
    console.error('[portal-theme] error:', err);
    return NextResponse.json(DEFAULTS);
  }
}

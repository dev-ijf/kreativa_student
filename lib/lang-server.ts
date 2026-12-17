import { cookies } from 'next/headers';
import { LANG_COOKIE } from '@/lib/lang-cookie';
import { getLocalTenant } from '@/lib/portal-theme-server';

export async function isTalentaHost(host: string): Promise<boolean> {
  const localTenant = await getLocalTenant(host);
  return localTenant ? localTenant === 'talenta' : host.toLowerCase().includes('talentajuara');
}

/** The user's own choice if there is one, else the school default (Talenta: Indonesian, Kreativa: English). */
export async function resolveLang(host: string): Promise<'id' | 'en'> {
  const chosen = (await cookies()).get(LANG_COOKIE)?.value;
  if (chosen === 'id' || chosen === 'en') return chosen;
  return (await isTalentaHost(host)) ? 'id' : 'en';
}

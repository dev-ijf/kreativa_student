// Localhost-only tenant switch: lets developers preview each school's portal.
// Ignored on every other host.
export const LOCAL_TENANT_COOKIE = 'local_tenant';

export const LOCAL_TENANTS = {
  kreativa: { label: 'Kreativa', domain: 'student.kreativaglobal.sch.id' },
  talenta:  { label: 'Talenta',  domain: 'student.talentajuara.sch.id' },
} as const;

export type LocalTenant = keyof typeof LOCAL_TENANTS;

export function isLocalhost(host: string): boolean {
  const h = host.toLowerCase().trim().split(':')[0];
  return h === 'localhost' || h === '127.0.0.1';
}

export function parseLocalTenant(value: string | undefined): LocalTenant | null {
  return value === 'kreativa' || value === 'talenta' ? value : null;
}

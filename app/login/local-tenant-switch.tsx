'use client';

import { LOCAL_TENANT_COOKIE, LOCAL_TENANTS, type LocalTenant } from '@/lib/local-tenant';

function saveTenant(tenant: LocalTenant) {
  document.cookie = `${LOCAL_TENANT_COOKIE}=${tenant}; path=/; max-age=31536000; samesite=lax`;
}

/** Rendered by the login page on localhost only. */
export function LocalTenantSwitch({ active }: { active: LocalTenant }) {
  const select = (tenant: LocalTenant) => {
    saveTenant(tenant);
    // Full reload: DynamicFavicon edits <head> by hand, which crashes router.refresh() when the theme changes.
    window.location.reload();
  };

  return (
    <div
      role="group"
      aria-label="Pilih sekolah (localhost)"
      className="fixed top-4 left-1/2 max-lg:left-4 max-lg:translate-x-0 z-50 -translate-x-1/2 flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-white p-1 shadow-md"
    >
      <span className="px-2 text-xs text-[#64748B]">localhost</span>
      {(Object.keys(LOCAL_TENANTS) as LocalTenant[]).map(tenant => (
        <button
          key={tenant}
          type="button"
          aria-pressed={tenant === active}
          title={LOCAL_TENANTS[tenant].domain}
          onClick={() => select(tenant)}
          className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
            tenant === active ? 'bg-[#0F172A] text-white' : 'text-[#475569] hover:bg-[#F1F5F9]'
          }`}
        >
          {LOCAL_TENANTS[tenant].label}
        </button>
      ))}
    </div>
  );
}

import { BookOpen, BrainCircuit, Target, type LucideIcon } from 'lucide-react';
import { usePortalTheme, type PortalTheme } from '@/lib/portal-theme';
import { useApp } from '@/lib/theme';

/** Each school has its own LMS, on a separate site. */
const LMS_URL: Record<PortalTheme['tenant'], string> = {
  kreativa: 'https://learn.kreativaglobal.sch.id/',
  talenta: 'https://learn.talentajuara.sch.id/',
};

export interface AppModule {
  id: string;
  name: string;
  Icon: LucideIcon;
  accent: string;
  /** Left out while the module is not available yet. */
  href?: string;
  /** The module is another site, so it opens in a new tab. */
  external?: boolean;
  /** Route prefix that belongs to the module. */
  match?: string;
}

/** Modules on the start page and in the avatar menu. Give a module an href to enable it. */
export function useAppModules(): AppModule[] {
  const { t } = useApp();
  const { tenant } = usePortalTheme();
  return [
    { id: 'tka', name: t.tka, Icon: Target, accent: '#0369a1', href: '/tka/dashboard', match: '/tka' },
    { id: 'adaptive', name: 'Adaptive Learning', Icon: BrainCircuit, accent: '#7c3aed', href: '/adaptive/dashboard', match: '/adaptive' },
    { id: 'lms', name: 'LMS', Icon: BookOpen, accent: '#059669', href: LMS_URL[tenant], external: true },
  ];
}

export function openExternalModule(href: string) {
  window.open(href, '_blank', 'noopener,noreferrer');
}

import { BookOpen, BrainCircuit, Target, type LucideIcon } from 'lucide-react';
import { useApp } from '@/lib/theme';

export interface AppModule {
  id: string;
  name: string;
  Icon: LucideIcon;
  accent: string;
  /** Left out while the module is not available yet. */
  href?: string;
  /** Route prefix that belongs to the module. */
  match?: string;
}

/** Modules on the start page and in the avatar menu. Give a module an href to enable it. */
export function useAppModules(): AppModule[] {
  const { t } = useApp();
  return [
    { id: 'tka', name: t.tka, Icon: Target, accent: '#0369a1', href: '/tka/dashboard', match: '/tka' },
    { id: 'adaptive', name: 'Adaptive Learning', Icon: BrainCircuit, accent: '#7c3aed', href: '/adaptive/dashboard', match: '/adaptive' },
    { id: 'lms', name: 'LMS', Icon: BookOpen, accent: '#059669' },
  ];
}

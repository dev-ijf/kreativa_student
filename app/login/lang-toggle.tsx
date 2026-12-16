'use client';

import { useRouter } from 'next/navigation';
import { useApp } from '@/lib/theme';
import type { LoginLocale } from './copy';

/** One button left of the theme toggle: shows the current language, a click switches to the other. */
export function LangToggle({ locale, label }: { locale: LoginLocale; label: string }) {
  const router = useRouter();
  const { setLang } = useApp();

  const toggle = () => {
    setLang(locale === 'id' ? 'en' : 'id'); // app-wide choice (lib/theme.tsx); also stores the cookie the server reads
    router.refresh();
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className="absolute top-4 right-16 z-20 flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-white/15 text-xs font-bold uppercase tracking-wide text-white shadow-md backdrop-blur-md transition-colors hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
    >
      {locale}
    </button>
  );
}

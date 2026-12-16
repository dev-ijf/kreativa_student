'use client';

import { useApp } from '@/lib/theme';

/** Uses the app-wide dark mode (lib/theme.tsx), so the choice carries over after sign-in. */
export function ThemeToggle({ labels }: { labels: { dark: string; light: string } }) {
  const { dark: appDark, darkChosen, setDark } = useApp();
  // Login defaults to light: the app's dark default only counts once the user has chosen it
  const dark = appDark && darkChosen;
  const toggle = () => setDark(!dark);

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? labels.light : labels.dark}
      title={dark ? labels.light : labels.dark}
      className="absolute top-4 right-4 z-20 flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-white/15 text-white shadow-md backdrop-blur-md transition-colors hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
    >
      <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {dark ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
          </>
        ) : (
          <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
        )}
      </svg>
    </button>
  );
}

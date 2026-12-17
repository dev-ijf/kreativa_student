'use client';

import { useCallback, useEffect, useRef } from 'react';

/**
 * While `active`, the phone or browser back button calls `onBack` instead of leaving the page.
 * The browser cannot cancel a back press, so this keeps one extra history entry for the same page:
 * a back press removes it, then it is put back.
 * Returns `leave`, which really goes back, or to `fallback` when there is nothing to go back to.
 */
export function useBackGuard(active: boolean, pathname: string | null, onBack: () => void, fallback: string, push: (href: string) => void) {
  const onBackRef = useRef(onBack);
  useEffect(() => {
    onBackRef.current = onBack;
  });

  useEffect(() => {
    if (!active) return;
    const isGuard = () => !!window.history.state?.backGuard;
    // No URL argument, so the Next.js router does not treat this as a navigation.
    // After a reload the page may already be on the extra entry.
    const addGuard = () => {
      if (!isGuard()) window.history.pushState({ backGuard: true }, '');
    };
    const onPopState = () => {
      // A different path means the page is really being left
      if (window.location.pathname !== pathname || isGuard()) return;
      addGuard();
      onBackRef.current();
    };
    addGuard();
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      // Finished on this same page (result screen): drop the extra entry, so one back press leaves.
      // After a navigation the current entry is another page's, and stays.
      if (isGuard() && window.location.pathname === pathname) window.history.back();
    };
  }, [active, pathname]);

  return useCallback(() => {
    // The extra entry and the page itself
    if (window.history.length > 2) window.history.go(-2);
    else push(fallback);
  }, [push, fallback]);
}

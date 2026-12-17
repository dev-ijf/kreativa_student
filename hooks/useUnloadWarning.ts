'use client';

import { useEffect } from 'react';

let allowed = false;

/** Call when the student has already confirmed leaving, so the browser does not ask a second time. */
export function allowUnload() {
  allowed = true;
}

/** While `active`, the browser asks before the tab is closed or reloaded. It shows its own text, which a page cannot change. */
export function useUnloadWarning(active: boolean) {
  useEffect(() => {
    if (!active) return;
    allowed = false;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (allowed) return;
      e.preventDefault();
      e.returnValue = true; // older browsers ignore preventDefault here
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [active]);
}

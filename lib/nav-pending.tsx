'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { LeaveSessionContext } from '@/lib/header-note';

type NavPending = {
  pendingHref: string | null;
  begin: (href: string) => void;
};

const Ctx = createContext<NavPending>({ pendingHref: null, begin: () => {} });

export function useNavPending() {
  return useContext(Ctx);
}

/** Opens a menu page. Asks first when that would leave an unfinished TKA practice or try out. */
export function useOpenPage() {
  const router = useRouter();
  const pathname = usePathname();
  const { begin } = useNavPending();
  const leaveSession = useContext(LeaveSessionContext);
  return (href: string) => {
    // Pending state only clears when the path changes, so never begin for the current page
    if (pathname === href) return;
    leaveSession(() => {
      begin(href);
      router.push(href);
    });
  };
}

export function NavPendingProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  return (
    <Ctx.Provider value={{ pendingHref, begin: setPendingHref }}>
      {pendingHref && (
        <div
          aria-hidden
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            height: 3,
            zIndex: 9999,
            background: 'linear-gradient(90deg, transparent, #6C63FF, transparent)',
            backgroundSize: '200% 100%',
            animation: 'navbar 0.9s linear infinite',
          }}
        />
      )}
      <style>{`@keyframes navbar{0%{background-position:100% 0}100%{background-position:-100% 0}}`}</style>
      {children}
    </Ctx.Provider>
  );
}

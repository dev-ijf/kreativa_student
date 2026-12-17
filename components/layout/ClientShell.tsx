'use client';

import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { Sidebar, TopNav, BottomNav, MobileTopBar } from '@/components/layout/Navs';
import { NavPendingProvider } from '@/lib/nav-pending';
import { useApp } from '@/lib/theme';
import { usePathname, useRouter } from 'next/navigation';

const PREFETCH_ROUTES = ['/home', '/tka/dashboard', '/tka', '/tka/history', '/tka/leaderboard', '/adaptive/dashboard', '/adaptive', '/adaptive/history', '/adaptive/leaderboard', '/profile'];

export function ClientShell({ children }: { children: React.ReactNode }) {
  const { C } = useApp();
  const bp = useBreakpoint();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    for (const route of PREFETCH_ROUTES) {
      if (route !== pathname) router.prefetch(route);
    }
  }, [pathname, router]);
  // The quiz session screen owns its own chrome (back arrow, time bar, etc.)
  // so we hide the global top bars on mobile/tablet to avoid double headers.
  const isQuizSession = !!pathname && /^\/(tka\/(practice|tryout)\/[^/]+|adaptive\/\d+)/.test(pathname);

  const pageContent = (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={pathname}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.14, ease: 'easeOut' }}
        style={{ flex: 1, display: 'flex', flexDirection: 'column' }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );

  let shell: React.ReactNode;
  if (bp.isDesktop) {
    shell = (
      <div style={{ display: 'flex', minHeight: '100vh', background: C.bg }}>
        <Sidebar />
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            minWidth: 0,
            overflow: 'auto',
          }}
        >
          {pageContent}
        </div>
      </div>
    );
  } else if (bp.isTablet) {
    shell = (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          minHeight: '100vh',
          background: C.bg,
        }}
      >
        {!isQuizSession && <TopNav />}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'auto' }}>
          {pageContent}
        </div>
      </div>
    );
  } else {
    shell = (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          minHeight: '100vh',
          background: C.bg,
        }}
      >
        {!isQuizSession && <MobileTopBar />}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'auto' }}>
          {pageContent}
        </div>
        {/* The launcher sits above the modules, so it has no module menu */}
        {pathname !== '/home' && <BottomNav />}
      </div>
    );
  }

  return <NavPendingProvider>{shell}</NavPendingProvider>;
}

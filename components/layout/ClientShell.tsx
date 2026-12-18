'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useBackGuard } from '@/hooks/useBackGuard';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { allowUnload, useUnloadWarning } from '@/hooks/useUnloadWarning';
import { Sidebar, TopNav, BottomNav, MobileTopBar } from '@/components/layout/Navs';
import { ConfirmDialog } from '@/components/ui';
import { HeaderNoteContext, LeaveSessionContext, UnfinishedWarningContext } from '@/lib/header-note';
import { NavPendingProvider } from '@/lib/nav-pending';
import { useStudentCopy } from '@/lib/student-copy';
import { useApp } from '@/lib/theme';
import { usePathname, useRouter } from 'next/navigation';

const PREFETCH_ROUTES = ['/home', '/tka/dashboard', '/tka', '/tryout', '/tka/leaderboard', '/adaptive/dashboard', '/adaptive', '/adaptive/history', '/adaptive/leaderboard', '/profile'];

const noSubscribe = () => () => {};

export function ClientShell({ children }: { children: React.ReactNode }) {
  const { C, t } = useApp();
  const tx = useStudentCopy();
  const bp = useBreakpoint();
  // False in the server HTML and while hydrating, true right after
  const widthKnown = useSyncExternalStore(noSubscribe, () => true, () => false);
  const pathname = usePathname();
  const router = useRouter();
  const [headerNote, setHeaderNote] = useState<string | null>(null);
  // Set while the leave dialog is open. `go` is where to go after confirming; without it, back
  const [leaving, setLeaving] = useState<{ go?: () => void } | null>(null);

  useEffect(() => {
    for (const route of PREFETCH_ROUTES) {
      if (route !== pathname) router.prefetch(route);
    }
  }, [pathname, router]);
  // The quiz session screen owns its own chrome (back arrow, time bar, etc.)
  // so we hide the global top bars on mobile/tablet to avoid double headers.
  const isQuizSession = !!pathname && /^\/(tka\/(practice|tryout)\/[^/]+|tryout\/\d+|adaptive\/\d+)/.test(pathname);
  // A TKA week is a detail page: on mobile it gets a back button and no module menu
  const weekNo = pathname?.match(/^\/tka\/(\d+)$/)?.[1];
  // Same while answering TKA questions: the page sends its progress to the top bar
  const tkaSession = pathname?.match(/^\/(?:tka\/)?(practice|tryout)\/[^/]+$/)?.[1];
  // These pages only send a note while questions are being answered, not while loading or on the result screen
  const sessionActive = !!tkaSession && headerNote !== null;
  const leaveDesc = tkaSession === 'tryout' ? tx.leaveTryoutDesc : tx.leavePracticeDesc;
  // The session can end behind the dialog, e.g. when the try out time runs out
  if (leaving && !sessionActive) setLeaving(null);
  const leaveSession = (go?: () => void) => {
    if (sessionActive) setLeaving({ go });
    else if (go) go();
    else router.back();
  };
  useUnloadWarning(sessionActive);
  const leaveNow = useBackGuard(sessionActive, pathname, () => setLeaving({}), pathname?.startsWith('/tryout/') ? '/tryout' : '/tka', router.push);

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
  if (!widthKnown) {
    // The server cannot know the screen width. Drawing a layout here would flash the desktop sidebar on phones.
    // No background either: the browser paints light or dark from html.dark (see app/layout.tsx).
    shell = <div style={{ minHeight: '100vh' }} />;
  } else if (bp.isDesktop) {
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
        {tkaSession ? (
          <MobileTopBar
            heading={tkaSession === 'tryout' ? t.tkaTryout : t.tkaPractice}
            title={headerNote ?? ''}
            onBack={() => leaveSession()}
          />
        ) : !isQuizSession && (
          <MobileTopBar
            title={weekNo ? [tx.weekNo(Number(weekNo)), headerNote].filter(Boolean).join(', ') : undefined}
            onBack={weekNo ? () => router.push('/tka') : undefined}
          />
        )}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'auto' }}>
          {pageContent}
        </div>
        {/* The launcher sits above the modules, so it has no module menu */}
        {pathname !== '/home' && !weekNo && !tkaSession && <BottomNav />}
      </div>
    );
  }

  return (
    <HeaderNoteContext.Provider value={setHeaderNote}>
      <LeaveSessionContext.Provider value={leaveSession}>
        <UnfinishedWarningContext.Provider value={sessionActive ? leaveDesc : null}>
          <NavPendingProvider>{shell}</NavPendingProvider>
        </UnfinishedWarningContext.Provider>
        <ConfirmDialog
          open={!!leaving}
          title={tkaSession === 'tryout' ? tx.leaveTryoutTitle : tx.leavePracticeTitle}
          description={leaveDesc}
          cancelLabel={t.cancel}
          confirmLabel={tx.leaveYes}
          confirmDanger
          onCancel={() => setLeaving(null)}
          onConfirm={() => {
            setLeaving(null);
            allowUnload();
            (leaving?.go ?? leaveNow)();
          }}
        />
      </LeaveSessionContext.Provider>
    </HeaderNoteContext.Provider>
  );
}

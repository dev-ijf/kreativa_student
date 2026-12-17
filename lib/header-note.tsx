'use client';

import { createContext, useContext, useEffect } from 'react';

/** Setter owned by ClientShell, which draws the mobile top bar. */
export const HeaderNoteContext = createContext<(note: string | null) => void>(() => {});

/** Shows a page's own detail (e.g. the dates of a TKA week) in the mobile top bar while the page is open. */
export function useHeaderNote(note: string | null | undefined) {
  const setNote = useContext(HeaderNoteContext);
  useEffect(() => {
    setNote(note || null);
    return () => setNote(null);
  }, [note, setNote]);
}

/**
 * Leaves a TKA practice or try out: runs `go`, or goes back without it.
 * ClientShell asks for confirmation first while questions are unfinished. On other pages `go` runs right away.
 */
export const LeaveSessionContext = createContext<(go?: () => void) => void>((go) => go?.());

/** What the student loses by leaving the open practice or try out. Null when nothing is unfinished. */
export const UnfinishedWarningContext = createContext<string | null>(null);

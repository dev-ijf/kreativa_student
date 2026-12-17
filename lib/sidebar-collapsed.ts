'use client';

import { useSyncExternalStore } from 'react';

const STORAGE_KEY = 'kreativa.sidebar.collapsed';
const listeners = new Set<() => void>();
let collapsed: boolean | null = null;

function read(): boolean {
  if (collapsed === null) {
    try {
      collapsed = localStorage.getItem(STORAGE_KEY) === '1';
    } catch {
      collapsed = false;
    }
  }
  return collapsed;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function setCollapsed(next: boolean) {
  collapsed = next;
  try {
    localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
  } catch {
    // ignore (private mode): the choice still holds until reload
  }
  listeners.forEach((l) => l());
}

/** Whether the desktop sidebar shows icons only; remembered per browser. */
export function useSidebarCollapsed(): [boolean, (next: boolean) => void] {
  return [useSyncExternalStore(subscribe, read, () => false), setCollapsed];
}

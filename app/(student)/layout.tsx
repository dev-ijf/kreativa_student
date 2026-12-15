import React from 'react';
import { ClientShell } from '@/components/layout/ClientShell';

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return <ClientShell>{children}</ClientShell>;
}

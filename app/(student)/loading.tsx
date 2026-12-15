'use client';

import React from 'react';
import { useApp } from '@/lib/theme';

export default function Loading() {
  const { C } = useApp();
  return (
    <div
      style={{
        flex: 1,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '40vh',
      }}
    >
      <div
        style={{
          width: 28,
          height: 28,
          border: `3px solid ${C.border}`,
          borderTopColor: C.brand,
          borderRadius: '50%',
          animation: 'spin .6s linear infinite',
        }}
      />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}

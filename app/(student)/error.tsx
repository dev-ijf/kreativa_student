'use client';

import { useStudentCopy } from '@/lib/student-copy';
import React from 'react';

export default function StudentError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const tx = useStudentCopy();
  return (
    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 32,
        gap: 16,
        minHeight: '50vh',
      }}
    >
      <div style={{ fontSize: 40 }}>⚠️</div>
      <div
        style={{
          fontWeight: 700,
          fontSize: 18,
          color: '#ef4444',
          textAlign: 'center',
        }}
      >
        {/internal server error/i.test(error.message || '')
          ? tx.errorRetry
          : error.message || tx.errorGeneric}
      </div>
      <button
        onClick={reset}
        style={{
          padding: '10px 24px',
          borderRadius: 10,
          border: 'none',
          background: '#4F46E5',
          color: '#fff',
          fontWeight: 700,
          fontSize: 15,
          cursor: 'pointer',
          fontFamily: 'inherit',
        }}
      >
        {tx.tryAgain}
      </button>
    </div>
  );
}

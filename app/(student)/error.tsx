'use client';

import React from 'react';

export default function StudentError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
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
          ? 'Terjadi kesalahan. Coba lagi.'
          : error.message || 'Terjadi kesalahan'}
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
        Coba lagi
      </button>
    </div>
  );
}

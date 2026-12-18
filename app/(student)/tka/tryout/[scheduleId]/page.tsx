'use client';

import React, { use } from 'react';
import TryoutRunner from '@/components/tka/TryoutRunner';

export default function TkaTryoutPage({ params }: { params: Promise<{ scheduleId: string }> }) {
  const { scheduleId } = use(params);
  return (
    <TryoutRunner
      startUrl={`/api/tka/tryouts/${scheduleId}/start`}
      backHref="/tka"
      reviewHref={(sessionId) => `/tka/tryout/${scheduleId}/review?session=${sessionId}`}
    />
  );
}

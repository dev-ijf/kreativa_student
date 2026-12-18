'use client';

import React, { use } from 'react';
import TryoutRunner from '@/components/tka/TryoutRunner';

export default function GeneralTryoutRunPage({ params }: { params: Promise<{ formId: string }> }) {
  const { formId } = use(params);
  return (
    <TryoutRunner
      startUrl={`/api/tka/tryout-packages/${formId}/start`}
      backHref="/tryout"
      reviewHref={(sessionId) => `/tryout/${formId}/review?session=${sessionId}`}
    />
  );
}

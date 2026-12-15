'use client';

import React, { useState, useEffect, use } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useApp } from '@/lib/theme';
import { useBreakpoint } from '@/hooks/useBreakpoint';


interface ReviewItem {
  itemId: string;
  sortOrder: number;
  itemType: string;
  stemHtml: string;
  options: { key: string; textHtml: string }[];
  correctAnswer: unknown;
  steps: { step: string; html: string }[];
  studentAnswer: unknown;
  isCorrect: boolean | null;
  points: number | null;
}

export default function TryoutReviewPage({ params }: { params: Promise<{ scheduleId: string }> }) {
  void use(params); // scheduleId not needed here, we use query param sessionId
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionId = searchParams.get('session');
  const { C, t, fs } = useApp();
  const bp = useBreakpoint();

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<{
    scorePct: number | null;
    stars: number;
    correctItems: number;
    totalItems: number;
    items: ReviewItem[];
  } | null>(null);
  const [expandedItem, setExpandedItem] = useState<string | null>(null);

  useEffect(() => {
    if (!sessionId) return;
    (async () => {
      try {
        const res = await fetch(`/api/tka/tryouts/${sessionId}/review`);
        if (!res.ok) {
          alert('Pembahasan belum tersedia.');
          router.back();
          return;
        }
        setData(await res.json() as typeof data);
      } catch {
        router.back();
      } finally {
        setLoading(false);
      }
    })();
  }, [sessionId]);

  if (loading || !data) {
    return (
      <div style={{ padding: 32, textAlign: 'center', color: C.textSub, fontSize: fs(14) }}>
        {t.loading}
      </div>
    );
  }

  return (
    <div style={{ padding: bp.isMobile ? '12px 10px' : '24px 24px', maxWidth: 720, margin: '0 auto' }}>
      <button
        onClick={() => router.push('/tka')}
        style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.textSub, fontSize: fs(13), marginBottom: 16 }}
      >
        ← Kembali ke Peta
      </button>

      <h1 style={{ fontSize: fs(18), fontWeight: 800, color: C.text, marginBottom: 4 }}>
        {t.tkaReviewTitle}
      </h1>
      <div style={{ fontSize: fs(13), color: C.textSub, marginBottom: 20 }}>
        {data.correctItems}/{data.totalItems} benar
        {data.scorePct !== null ? ` · ${data.scorePct.toFixed(1)}%` : ''}
        {' · '}
        {'★'.repeat(data.stars)}{'☆'.repeat(3 - data.stars)}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {data.items.map((item, idx) => {
          const isExpanded = expandedItem === item.itemId;
          const correctAns = Array.isArray(item.correctAnswer)
            ? (item.correctAnswer as string[]).join(', ')
            : String(item.correctAnswer ?? '');
          const studentAns = Array.isArray(item.studentAnswer)
            ? (item.studentAnswer as string[]).join(', ')
            : String(item.studentAnswer ?? '-');

          return (
            <div
              key={item.itemId}
              style={{
                background: item.isCorrect === true ? '#ecfdf5' : item.isCorrect === false ? '#fef2f2' : C.surface2,
                border: `1.5px solid ${item.isCorrect === true ? '#6ee7b7' : item.isCorrect === false ? '#fca5a5' : C.border}`,
                borderRadius: 12,
                overflow: 'hidden',
              }}
            >
              <div style={{ padding: '12px 16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <span
                    style={{
                      fontSize: fs(11),
                      fontWeight: 700,
                      color: item.isCorrect === true ? '#059669' : item.isCorrect === false ? '#dc2626' : C.textSub,
                    }}
                  >
                    {item.isCorrect === true ? '✓' : item.isCorrect === false ? '✗' : '–'} Soal {idx + 1}
                  </span>
                  {item.points !== null && (
                    <span style={{ fontSize: fs(10), color: C.textSub }}>
                      {item.points.toFixed(2)} poin
                    </span>
                  )}
                </div>
                <span dangerouslySetInnerHTML={{ __html: item.stemHtml }} style={{ fontSize: fs(14), color: C.text, lineHeight: 1.6 }} />
                <div style={{ marginTop: 8, fontSize: fs(12) }}>
                  <span style={{ color: C.textSub }}>Jawabanmu: </span>
                  <span style={{ color: item.isCorrect ? '#059669' : '#dc2626', fontWeight: 600 }}>
                    {studentAns}
                  </span>
                </div>
                {!item.isCorrect && (
                  <div style={{ fontSize: fs(12), marginTop: 2 }}>
                    <span style={{ color: C.textSub }}>Jawaban benar: </span>
                    <span style={{ color: '#059669', fontWeight: 600 }}>{correctAns}</span>
                  </div>
                )}
              </div>

              {item.steps.length > 0 && (
                <>
                  <button
                    onClick={() => setExpandedItem(isExpanded ? null : item.itemId)}
                    style={{
                      width: '100%',
                      background: 'transparent',
                      border: 'none',
                      borderTop: `1px solid ${C.border}`,
                      cursor: 'pointer',
                      padding: '8px 16px',
                      textAlign: 'left',
                      fontSize: fs(12),
                      color: '#6366f1',
                      fontWeight: 600,
                    }}
                  >
                    {isExpanded ? '▲ Sembunyikan pembahasan' : '▼ Lihat pembahasan'}
                  </button>
                  {isExpanded && (
                    <div style={{ padding: '12px 16px', borderTop: `1px solid ${C.border}` }}>
                      {item.steps.map((s, si) => (
                        <div key={si} style={{ marginBottom: 8 }}>
                          <div style={{ fontSize: fs(11), fontWeight: 700, color: C.textSub }}>{s.step}</div>
                          <span dangerouslySetInnerHTML={{ __html: s.html }} style={{ fontSize: fs(13), color: C.text }} />
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

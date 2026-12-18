'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useApp } from '@/lib/theme';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import TryoutHistory from '@/components/tka/TryoutHistory';

interface Pkg {
  formId: number;
  formCode: string;
  name: string;
  totalItems: number;
  durationMin: number;
  attempts: number;
  inProgress: boolean;
  bestScore: number | null;
  lastSessionId: string | null;
}
interface Subject {
  code: string;
  name: string;
  packages: Pkg[];
}

const COPY = {
  id: {
    title: 'Try Out', desc: 'Simulasi TKA lengkap, bukan per bab. Soal dan pilihan jawaban diacak untuk setiap siswa.',
    tabPackages: 'Paket Soal', tabHistory: 'Riwayat',
    items: 'soal', minutes: 'menit', start: 'Mulai', resume: 'Lanjutkan', retry: 'Ulangi', review: 'Pembahasan',
    best: 'Terbaik', attempts: (n: number) => `${n}x dikerjakan`, empty: 'Belum ada paket Try Out untuk jenjangmu.',
    notEnrolled: 'Kamu belum terdaftar di program TKA. Hubungi admin.', loading: 'Memuat...', failed: 'Gagal memuat. Coba lagi.',
    done: 'Selesai', inProgress: 'Sedang dikerjakan',
  },
  en: {
    title: 'Try Out', desc: 'Full TKA simulations, not per chapter. Questions and answer options are shuffled for every student.',
    tabPackages: 'Packages', tabHistory: 'History',
    items: 'questions', minutes: 'min', start: 'Start', resume: 'Resume', retry: 'Retry', review: 'Review',
    best: 'Best', attempts: (n: number) => `${n} attempt${n === 1 ? '' : 's'}`, empty: 'No Try Out packages for your level yet.',
    notEnrolled: 'You are not enrolled in the TKA program. Contact your admin.', loading: 'Loading...', failed: 'Failed to load. Try again.',
    done: 'Done', inProgress: 'In progress',
  },
};

function TryoutContent() {
  const { C, fs, lang } = useApp();
  const bp = useBreakpoint();
  const router = useRouter();
  const params = useSearchParams();
  const c = COPY[lang === 'en' ? 'en' : 'id'];

  const tab: 'paket' | 'riwayat' = params.get('tab') === 'riwayat' ? 'riwayat' : 'paket';
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [enrolled, setEnrolled] = useState(true);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [subjectCode, setSubjectCode] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/tka/tryout-packages');
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as { level: string | null; subjects: Subject[] };
        setEnrolled(data.level !== null);
        setSubjects(data.subjects);
        setSubjectCode((prev) => prev ?? data.subjects[0]?.code ?? null);
      } catch (e) {
        console.error(e);
        setFailed(true);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const subject = subjects.find((s) => s.code === subjectCode) ?? subjects[0];

  const setTab = (next: 'paket' | 'riwayat') => router.replace(next === 'riwayat' ? '/tryout?tab=riwayat' : '/tryout');

  const tabBtn = (id: 'paket' | 'riwayat', label: string) => (
    <button
      key={id}
      type="button"
      onClick={() => setTab(id)}
      style={{
        flex: 1,
        padding: '10px 14px',
        borderRadius: 12,
        border: `1.5px solid ${tab === id ? '#6366f1' : C.border}`,
        background: tab === id ? C.brandLight : C.surface2,
        color: tab === id ? '#6366f1' : C.textSub,
        fontSize: fs(15),
        fontWeight: 700,
        cursor: 'pointer',
      }}
    >
      {label}
    </button>
  );

  return (
    <div style={{ padding: bp.isMobile ? '12px 10px 24px' : '24px 32px', width: '100%', maxWidth: 900, margin: '0 auto' }}>
      <h1 style={{ fontSize: fs(24), fontWeight: 900, color: C.text, marginBottom: 4 }}>{c.title}</h1>
      <p style={{ fontSize: fs(15), color: C.textSub, marginBottom: 16 }}>{c.desc}</p>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {tabBtn('paket', c.tabPackages)}
        {tabBtn('riwayat', c.tabHistory)}
      </div>

      {tab === 'riwayat' ? (
        <TryoutHistory showTitle={false} />
      ) : loading ? (
        <div style={{ padding: 32, textAlign: 'center', color: C.textSub }}>{c.loading}</div>
      ) : failed ? (
        <div style={{ padding: 32, textAlign: 'center', color: C.red }}>{c.failed}</div>
      ) : !enrolled ? (
        <div style={{ padding: 32, textAlign: 'center', color: C.textSub }}>{c.notEnrolled}</div>
      ) : !subject ? (
        <div style={{ padding: 32, textAlign: 'center', color: C.textSub }}>{c.empty}</div>
      ) : (
        <>
          {subjects.length > 1 && (
            <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 6, marginBottom: 14 }}>
              {subjects.map((s) => {
                const on = s.code === subject.code;
                return (
                  <button
                    key={s.code}
                    type="button"
                    onClick={() => setSubjectCode(s.code)}
                    style={{
                      flexShrink: 0,
                      padding: '7px 16px',
                      borderRadius: 20,
                      border: `1.5px solid ${on ? '#6366f1' : C.border}`,
                      background: on ? '#6366f1' : C.surface2,
                      color: on ? '#fff' : C.textSub,
                      fontSize: fs(14),
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {s.name}
                  </button>
                );
              })}
            </div>
          )}

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: bp.isMobile ? '1fr' : 'repeat(auto-fill, minmax(260px, 1fr))',
              gap: 12,
            }}
          >
            {subject.packages.map((p) => {
              const done = p.attempts > 0 && !p.inProgress;
              return (
                <div
                  key={p.formId}
                  style={{
                    background: C.surface,
                    border: `1.5px solid ${p.inProgress ? '#fde68a' : C.border}`,
                    borderRadius: 16,
                    padding: '14px 16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                    <div style={{ fontSize: fs(16), fontWeight: 800, color: C.text }}>{p.name}</div>
                    <div style={{ fontSize: fs(11), color: C.textSub, opacity: 0.8 }}>{p.formCode}</div>
                  </div>
                  <div style={{ fontSize: fs(13), color: C.textSub }}>
                    {p.totalItems} {c.items} · {p.durationMin} {c.minutes}
                  </div>
                  <div style={{ fontSize: fs(13), color: C.textSub, minHeight: 18 }}>
                    {p.inProgress
                      ? c.inProgress
                      : done
                        ? `${c.best}: ${p.bestScore !== null ? p.bestScore.toFixed(0) : '-'}% · ${c.attempts(p.attempts)}`
                        : ''}
                  </div>
                  <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                    <button
                      type="button"
                      onClick={() => router.push(`/tryout/${p.formId}`)}
                      style={{
                        flex: 1,
                        background: p.inProgress ? '#d97706' : '#6366f1',
                        color: '#fff',
                        border: 'none',
                        borderRadius: 10,
                        padding: '9px 12px',
                        fontSize: fs(14),
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {p.inProgress ? c.resume : done ? c.retry : c.start}
                    </button>
                    {p.lastSessionId && (
                      <button
                        type="button"
                        onClick={() => router.push(`/tryout/${p.formId}/review?session=${p.lastSessionId}`)}
                        style={{
                          background: C.surface2,
                          color: C.text,
                          border: `1px solid ${C.border}`,
                          borderRadius: 10,
                          padding: '9px 12px',
                          fontSize: fs(14),
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {c.review}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

export default function TryoutPage() {
  return (
    <Suspense fallback={null}>
      <TryoutContent />
    </Suspense>
  );
}

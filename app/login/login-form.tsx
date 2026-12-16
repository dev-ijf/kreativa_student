'use client';

import { signIn } from 'next-auth/react';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';

interface LoginFormProps {
  variant: 'desktop' | 'mobile';
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ERROR_MESSAGES: Record<string, string> = {
  CredentialsSignin:      'Email atau password salah.',
  TooManyAttempts:        'Terlalu banyak percobaan. Coba lagi dalam 15 menit.',
  OAuthAccountNotLinked:  'Akun ini terdaftar dengan metode lain.',
  default:                'Login gagal. Coba lagi.',
};

function EyeIcon({ open }: { open: boolean }) {
  return open ? (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
      <circle cx="12" cy="12" r="3"/>
    </svg>
  ) : (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
      <line x1="1" y1="1" x2="23" y2="23"/>
    </svg>
  );
}

function GoogleIcon() {
  return (
    <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14M12 5l7 7-7 7"/>
    </svg>
  );
}

export function LoginForm({ variant }: LoginFormProps) {
  const params   = useSearchParams();
  const urlError = params.get('error');

  const [showCredentials, setShowCredentials] = useState(false);
  const [email,        setEmail]        = useState('');
  const [password,     setPassword]     = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading,      setLoading]      = useState(false);
  const [error,        setError]        = useState<string | null>(
    urlError ? (ERROR_MESSAGES[urlError] ?? ERROR_MESSAGES.default) : null
  );

  const emailValid = EMAIL_RE.test(email);
  const canSubmit  = emailValid && password.length > 0 && !loading;

  const handleGoogleSignIn = () => signIn('google', { callbackUrl: '/dashboard' });

  const handleCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);
    setLoading(true);
    const res = await signIn('credentials', {
      email: email.trim().toLowerCase(),
      password,
      redirect: false,
      callbackUrl: '/dashboard',
    });
    setLoading(false);
    if (!res) { setError(ERROR_MESSAGES.default); return; }
    if (res.error) {
      setError(ERROR_MESSAGES[res.error] ?? `Login gagal (${res.error})`);
    } else if (res.ok) {
      window.location.replace('/dashboard');
    } else {
      setError(`Login gagal (status: ${res.status})`);
    }
  };

  // ── MOBILE ──────────────────────────────────────────────────────────────
  if (variant === 'mobile') {
    if (showCredentials) {
      return (
        <div className="w-full space-y-4">
          <button
            onClick={() => { setShowCredentials(false); setError(null); }}
            className="flex items-center gap-1 text-white/70 text-sm hover:text-white transition-colors mb-2"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 12H5M12 19l-7-7 7-7"/>
            </svg>
            Kembali
          </button>

          {error && (
            <div className="text-sm text-red-200 bg-white/10 rounded-xl px-4 py-3 text-center">{error}</div>
          )}

          <form onSubmit={handleCredentials} className="space-y-3" noValidate>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="Email"
              autoComplete="email"
              autoFocus
              className="w-full px-4 py-3 rounded-full bg-white text-[#0F172A] text-sm placeholder-[#94A3B8] outline-none focus:ring-2 focus:ring-white/50"
            />
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Password"
                autoComplete="current-password"
                className="w-full px-4 py-3 pr-11 rounded-full bg-white text-[#0F172A] text-sm placeholder-[#94A3B8] outline-none focus:ring-2 focus:ring-white/50"
              />
              <button type="button" onClick={() => setShowPassword(v => !v)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#0F172A] transition-colors" tabIndex={-1}>
                <EyeIcon open={showPassword} />
              </button>
            </div>
            <button type="submit" disabled={!canSubmit}
              className="w-full flex items-center justify-center gap-2 px-6 py-4 bg-white rounded-full shadow-lg hover:shadow-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed">
              <span className="text-base font-medium text-[#0F172A]">{loading ? 'Masuk...' : 'Masuk'}</span>
            </button>
          </form>
        </div>
      );
    }

    return (
      <div className="w-full space-y-4">
        {error && (
          <div className="text-sm text-red-200 bg-white/10 rounded-xl px-4 py-3 text-center">{error}</div>
        )}

        <button onClick={handleGoogleSignIn}
          className="w-full flex items-center justify-center gap-3 px-6 py-4 bg-white rounded-full shadow-lg hover:shadow-xl transition-all">
          <GoogleIcon />
          <span className="text-base font-semibold text-[#0F172A]">Masuk dengan SSO Google</span>
        </button>

        <p className="text-white/60 text-xs text-center">Masuk otomatis dengan akun student atau parent</p>

        <button onClick={() => setShowCredentials(true)}
          className="w-full flex items-center justify-center gap-2 text-white/80 hover:text-white text-sm font-medium mt-4 transition-colors py-2">
          Masuk dengan username &amp; password <ArrowIcon />
        </button>
      </div>
    );
  }

  // ── DESKTOP ──────────────────────────────────────────────────────────────
  if (showCredentials) {
    return (
      <div className="w-full space-y-4">
        <button
          onClick={() => { setShowCredentials(false); setError(null); }}
          className="flex items-center gap-1 text-[#94A3B8] text-sm hover:text-[#475569] transition-colors mb-1"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12H5M12 19l-7-7 7-7"/>
          </svg>
          Kembali
        </button>

        {error && (
          <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-center">{error}</div>
        )}

        <form onSubmit={handleCredentials} className="space-y-3" noValidate>
          <div>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="Email"
              autoComplete="email"
              autoFocus
              className="w-full px-4 py-3 border border-[#E2E8F0] rounded-xl text-sm text-[#0F172A] placeholder-[#94A3B8] outline-none focus:ring-2 focus:ring-[#6366F1]/30 focus:border-[#6366F1]"
            />
            {email.length > 0 && !emailValid && (
              <p className="text-xs text-red-500 mt-1 ml-1">Format email tidak valid.</p>
            )}
          </div>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Password"
              autoComplete="current-password"
              className="w-full px-4 py-3 pr-11 border border-[#E2E8F0] rounded-xl text-sm text-[#0F172A] placeholder-[#94A3B8] outline-none focus:ring-2 focus:ring-[#6366F1]/30 focus:border-[#6366F1]"
            />
            <button type="button" onClick={() => setShowPassword(v => !v)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#475569] transition-colors" tabIndex={-1}>
              <EyeIcon open={showPassword} />
            </button>
          </div>
          <button type="submit" disabled={!canSubmit}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-[#6366F1] text-white rounded-full text-sm font-medium hover:bg-[#4F46E5] transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
            {loading ? 'Masuk...' : 'Masuk'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="w-full space-y-5">
      {error && (
        <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-center">{error}</div>
      )}

      <button onClick={handleGoogleSignIn}
        className="w-full flex items-center justify-center gap-3 px-4 py-3.5 bg-white border-2 border-[#E2E8F0] rounded-full hover:bg-[#F8FAFC] hover:border-[#CBD5E1] transition-all shadow-sm">
        <GoogleIcon />
        <span className="text-sm font-semibold text-[#0F172A]">Masuk dengan SSO Google</span>
      </button>

      <p className="text-[#94A3B8] text-xs text-center">Masuk otomatis dengan akun student atau parent</p>

      <button onClick={() => setShowCredentials(true)}
        className="w-full flex items-center justify-center gap-2 text-[#6366F1] hover:text-[#4F46E5] text-sm font-medium transition-colors py-1">
        Masuk dengan username &amp; password <ArrowIcon />
      </button>
    </div>
  );
}

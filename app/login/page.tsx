import { Suspense } from 'react';
import { headers } from 'next/headers';
import { getPortalTheme } from '@/lib/portal-theme-server';
import { LoginForm } from './login-form';

export default async function LoginPage() {
  const headersList = await headers();
  const host =
    headersList.get('host') || headersList.get('x-forwarded-host') || 'localhost';
  const theme = await getPortalTheme(host);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">

      {/* ===== MOBILE (< lg) ===== */}
      <div
        className="flex flex-col items-center justify-center min-h-screen lg:hidden px-6 py-12 relative"
        style={{ backgroundColor: theme.secondaryColor }}
      >
        {/* Decorative circles */}
        <div className="absolute top-20 left-10 w-32 h-32 rounded-full opacity-10 bg-white" />
        <div className="absolute bottom-32 right-8 w-48 h-48 rounded-full opacity-10 bg-white" />
        <div className="absolute top-40 right-12 w-20 h-20 rounded-full opacity-5 bg-white" />

        <div className="flex-1 flex flex-col items-center justify-center w-full max-w-sm relative z-10">
          {theme.secondaryLogoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={theme.secondaryLogoUrl}
              alt={theme.portalTitle}
              className="h-24 w-auto object-contain mb-8"
            />
          )}

          <h1 className="text-2xl font-bold text-white text-center mb-3">
            {theme.welcomeText}
          </h1>
          <p className="text-white/80 text-sm text-center mb-10">
            Access your courses, assignments, and academic progress seamlessly.
          </p>

          <Suspense fallback={null}>
            <LoginForm variant="mobile" />
          </Suspense>
        </div>

        <p className="text-white/60 text-xs text-center mt-8 relative z-10">
          &copy; {new Date().getFullYear()} {theme.portalTitle}
        </p>
      </div>

      {/* ===== DESKTOP (>= lg) ===== */}
      <div className="hidden lg:flex min-h-screen w-full">

        {/* Left panel (login) — fixed 480px, white background */}
        <div className="lg:w-[480px] lg:min-w-[480px] flex flex-col items-center justify-center p-10 relative bg-white overflow-hidden">
          {/* Decorative circles */}
          <div
            className="absolute top-16 left-8 w-24 h-24 rounded-full opacity-5 pointer-events-none"
            style={{ backgroundColor: theme.secondaryColor }}
          />
          <div
            className="absolute bottom-24 right-6 w-36 h-36 rounded-full opacity-5 pointer-events-none"
            style={{ backgroundColor: theme.secondaryColor }}
          />

          {/* White card with subtle shadow */}
          <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-sm relative z-10 border border-[#E2E8F0]">

            {/* Logo inside the card */}
            <div className="flex items-center justify-center gap-3 mb-8">
              {theme.logoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={theme.logoUrl}
                  alt={theme.portalTitle}
                  className="h-14 w-auto object-contain"
                />
              )}
            </div>

            <div className="mb-6">
              <p
                className="text-xs font-semibold tracking-wider uppercase mb-1"
                style={{ color: theme.secondaryColor }}
              >
                WELCOME BACK
              </p>
              <h2 className="text-xl font-bold text-[#0F172A]">
                {theme.welcomeText}
              </h2>
            </div>

            <Suspense fallback={null}>
              <LoginForm variant="desktop" />
            </Suspense>

            <p className="text-[10px] font-semibold tracking-wider uppercase text-center mt-6 text-[#94A3B8]">
              IMPORTANT
            </p>
            <p className="text-xs text-[#94A3B8] text-center mt-1">
              This app is only accessible with a registered email.
            </p>
          </div>

          {/* Copyright */}
          <p className="relative z-10 text-xs text-center mt-6 text-[#94A3B8]">
            &copy; {new Date().getFullYear()} {theme.portalTitle}
          </p>
        </div>

        {/* Right panel (background image) — fills remaining space */}
        <div className="flex-1 relative overflow-hidden bg-gray-100">
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: `url(${theme.loginBgUrl})` }}
          />
        </div>

      </div>
    </div>
  );
}

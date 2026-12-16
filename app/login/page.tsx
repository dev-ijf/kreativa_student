import { Suspense } from 'react';
import { cookies, headers } from 'next/headers';
import katex from 'katex';
import { LANG_COOKIE } from '@/lib/lang-cookie';
import { getLocalTenant, getPortalTheme } from '@/lib/portal-theme-server';
import { BACKDROP_CONTENT } from './backdrop-content';
import { LOGIN_COPY, type LoginLocale } from './copy';
import { LocalTenantSwitch } from './local-tenant-switch';
import { LangToggle } from './lang-toggle';
import { LearningBackdrop, MobileFormulas, type BackdropItem } from './learning-backdrop';
import { LoginForm } from './login-form';
import { ThemeToggle } from './theme-toggle';
import { TypedQuotes } from './typed-quotes';

function Copyright({ className }: { className: string }) {
  return (
    <p className={className}>
      &copy; {new Date().getFullYear()}{' '}
      <a
        href="https://kreativa.education"
        target="_blank"
        rel="noopener noreferrer"
        className="underline-offset-2 hover:underline focus-visible:underline"
      >
        Kreativa Education Network
      </a>
    </p>
  );
}

export default async function LoginPage() {
  const headersList = await headers();
  const host =
    headersList.get('host') || headersList.get('x-forwarded-host') || 'localhost';
  const theme = await getPortalTheme(host);
  const localTenant = await getLocalTenant(host);
  const isTalenta = localTenant ? localTenant === 'talenta' : host.toLowerCase().includes('talentajuara');
  // Default language follows the school (Talenta: Indonesian, Kreativa: English) until the user picks one
  const chosenLang = (await cookies()).get(LANG_COOKIE)?.value;
  const locale: LoginLocale =
    chosenLang === 'id' || chosenLang === 'en' ? chosenLang : isTalenta ? 'id' : 'en';
  const t = LOGIN_COPY[locale];

  // Formulas and terms interleaved (two formulas, then a term) for the floating backdrop
  const content = BACKDROP_CONTENT[locale];
  const backdropItems: BackdropItem[] = [];
  // Formula level follows the school, not the chosen language
  BACKDROP_CONTENT[isTalenta ? 'id' : 'en'].formulas.forEach((tex, i) => {
    backdropItems.push({ kind: 'math', html: katex.renderToString(tex, { output: 'html', throwOnError: false }) });
    const term = content.terms[(i - 1) / 2];
    if (i % 2 === 1 && term) backdropItems.push({ kind: 'term', text: term });
  });

  const school = theme.secondaryColor;

  return (
    <div
      lang={locale}
      className="min-h-screen flex bg-[var(--login-bg)] transition-colors duration-500 [--login-bg:var(--school)] [--login-tint:var(--school-tint)] [html.dark.dark-chosen_&]:[--login-bg:var(--school-dark)] [html.dark.dark-chosen_&]:[--login-tint:var(--school-tint-dark)]"
      style={{
        '--school': school,
        '--school-dark': `color-mix(in srgb, ${school} 24%, #070a14)`,
        '--school-tint': `color-mix(in srgb, color-mix(in srgb, ${school} 72%, #000) 58%, transparent)`,
        '--school-tint-dark': `color-mix(in srgb, color-mix(in srgb, ${school} 18%, #04060d) 80%, transparent)`,
      } as React.CSSProperties}
    >
      {localTenant && <LocalTenantSwitch active={localTenant} />}

      {/* Login panel: full width on mobile, phone-sized (390px) on desktop */}
      <div className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden px-6 py-12 lg:w-[390px] lg:shrink-0">
        <LangToggle locale={locale} label={t.language} />
        <ThemeToggle labels={{ dark: t.darkMode, light: t.lightMode }} />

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
            {t.title}
          </h1>
          <p className="text-white/80 text-[clamp(11px,3.6vw,14px)] whitespace-nowrap text-center mb-10">
            {t.subtitle}
          </p>

          <div className="w-full lg:max-w-[300px]">
            <Suspense fallback={null}>
              <LoginForm locale={locale} />
            </Suspense>
          </div>
        </div>

        <MobileFormulas items={backdropItems} locale={locale} />
        <TypedQuotes quotes={content.quotes} placement="panel" />

        <Copyright className="text-white/60 text-xs text-center mt-8 relative z-10" />
      </div>

      {/* Desktop photo: tinted with the school color, fading out of the panel on its left edge */}
      <div className="relative hidden flex-1 overflow-hidden lg:block">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${theme.loginBgUrl})` }}
        />
        <div className="absolute inset-0 bg-[var(--login-tint)] transition-colors duration-500" />
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              'linear-gradient(to right, var(--login-bg) 0%, color-mix(in srgb, var(--login-bg) 60%, transparent) 10%, color-mix(in srgb, var(--login-bg) 20%, transparent) 22%, transparent 36%)',
          }}
        />
        <LearningBackdrop items={backdropItems} level={isTalenta ? 'basic' : 'advanced'} locale={locale} />
        <TypedQuotes quotes={content.quotes} placement="photo" />
      </div>
    </div>
  );
}

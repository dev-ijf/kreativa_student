import type { Metadata } from 'next';
import { Source_Sans_3 } from 'next/font/google';
import { headers } from 'next/headers';
import { Providers } from '@/components/layout/Providers';
import { resolveLang } from '@/lib/lang-server';
import { getPortalTheme } from '@/lib/portal-theme-server';
import 'katex/dist/katex.min.css';
import './globals.css';

const sourceSans = Source_Sans_3({
  variable: '--font-source-sans',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800', '900'],
});

export async function generateMetadata(): Promise<Metadata> {
  const headersList = await headers();
  const host = headersList.get('host') || headersList.get('x-forwarded-host') || 'localhost';
  const portalTheme = await getPortalTheme(host);

  return {
    title: portalTheme.portalTitle,
    description: 'Student adaptive learning platform',
    // Favicon links are set only by DynamicFavicon, which falls back to a local copy
  };
}

// Runs before the first paint, so a saved dark mode does not flash white on reload. Keys match lib/theme.tsx.
const DARK_MODE_SCRIPT = `try{if(localStorage.getItem('kreativa.dark')==='1'&&localStorage.getItem('kreativa.dark.chosen')==='1')document.documentElement.classList.add('dark')}catch(e){}`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const headersList = await headers();
  const host = headersList.get('host') || headersList.get('x-forwarded-host') || 'localhost';
  const [portalTheme, lang] = await Promise.all([getPortalTheme(host), resolveLang(host)]);

  return (
    <html lang={lang} className={sourceSans.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: DARK_MODE_SCRIPT }} />
      </head>
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          fontFamily:
            "var(--font-source-sans), 'Source Sans 3', 'Segoe UI', sans-serif",
          WebkitFontSmoothing: 'antialiased',
          MozOsxFontSmoothing: 'grayscale',
        }}
      >
        <Providers portalTheme={portalTheme} initialLang={lang}>{children}</Providers>
      </body>
    </html>
  );
}

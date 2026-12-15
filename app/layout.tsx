import type { Metadata } from 'next';
import { Source_Sans_3 } from 'next/font/google';
import { headers } from 'next/headers';
import { Providers } from '@/components/layout/Providers';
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
    icons: {
      icon: portalTheme.faviconUrl,
      shortcut: portalTheme.faviconUrl,
      apple: portalTheme.faviconUrl,
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const headersList = await headers();
  const host = headersList.get('host') || headersList.get('x-forwarded-host') || 'localhost';
  const portalTheme = await getPortalTheme(host);

  return (
    <html lang="en" className={sourceSans.variable}>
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
        <Providers portalTheme={portalTheme}>{children}</Providers>
      </body>
    </html>
  );
}

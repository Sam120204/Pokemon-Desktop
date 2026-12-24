import type { Metadata } from 'next';
import { Figtree, Geist_Mono, Pixelify_Sans } from 'next/font/google';
import Link from 'next/link';
import { ThemeToggle } from '@/components/ThemeToggle';
import './globals.css';

const figtree = Figtree({
  subsets: ['latin'],
  variable: '--font-figtree',
  display: 'swap',
});

const pixelify = Pixelify_Sans({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-pixelify',
  display: 'swap',
});

const geistMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-geist-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'poképet · Pokémon pets for Codex',
  description:
    'Browse, preview, and install still, pixel-art Pokémon pets for Codex, with v1 and v2 support.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${figtree.variable} ${pixelify.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <body>
        <header className="site-header">
          <div className="container site-header-inner">
            <Link href="/" className="brand" id="nav-brand">
              <span>poképet</span>
            </Link>
            <nav className="site-nav" aria-label="Main navigation">
              <Link href="/" className="nav-link" id="nav-gallery">
                Gallery
              </Link>
              <Link href="/docs" className="nav-link" id="nav-docs">
                Docs
              </Link>
              <Link href="/validate" className="nav-link" id="nav-validate">
                Validate
              </Link>
              <a href="/api/manifest" className="nav-link" id="nav-manifest">
                Manifest
              </a>
              <ThemeToggle />
            </nav>
          </div>
        </header>

        <main className="main-content">{children}</main>

        <footer className="site-footer">
          <div className="container">
            Non-commercial fan project · Pokémon © Nintendo / Game Freak / Creatures Inc. · Sprite credits are on each pet page
          </div>
        </footer>
      </body>
    </html>
  );
}

import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import Link from 'next/link';
import { ThemeToggle } from '@/components/ThemeToggle';
import './globals.css';

const geist = Geist({
  subsets: ['latin'],
  variable: '--font-geist',
  display: 'swap',
});

const geistMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-geist-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'poképet · animated Pokémon pets for Codex',
  description:
    'Browse, preview, and install authentic pixel-art Pokémon pets for OpenAI Codex (Snorlax, Gengar, Pikachu, Psyduck, Ditto, Mega Charizard, Greninja, Lucario) with Codex v1 & v2 support.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`dark ${geist.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <body>
        <header className="site-header">
          <div className="container site-header-inner">
            <Link href="/" className="brand" id="nav-brand">
              <span className="brand-icon">&gt;_</span>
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
            Non-commercial fan project · Pokémon © Nintendo / Game Freak / Creatures Inc. · Gen 5
            sprites via Pokémon Showdown / Smogon · Codex v1 &amp; v2 compatible
          </div>
        </footer>
      </body>
    </html>
  );
}

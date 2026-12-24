import type { Metadata } from 'next';
import { JetBrains_Mono, Space_Grotesk } from 'next/font/google';
import Link from 'next/link';
import './globals.css';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-space-grotesk',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'poképet · Authentic Pokémon Pets for OpenAI Codex',
  description:
    'Browse, preview, and install authentic pixel-art Pokémon Codex Pets (Snorlax, Gengar, Pikachu & more) with full Codex v1 & v2 compatibility.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${spaceGrotesk.variable} ${jetbrainsMono.variable}`}>
      <body>
        <header className="site-header">
          <div className="site-header-inner">
            <Link href="/" className="brand" id="nav-brand">
              <span className="brand-mark">PX</span>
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
            </nav>
          </div>
        </header>

        <main className="main-content">{children}</main>

        <footer className="site-footer">
          <div className="container site-footer-inner">
            <span>
              Non-commercial fan project. Pokémon © Nintendo / Game Freak / Creatures Inc. Sprites
              via PMDCollab/SpriteCollab.
            </span>
            <span>MIT Code · Codex v1 &amp; v2 compatible</span>
          </div>
        </footer>
      </body>
    </html>
  );
}

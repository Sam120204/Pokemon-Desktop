import type { Metadata } from 'next';
import { CODEX_ANIMATION_ROWS } from '@pokemon-desktop/core';

export const metadata: Metadata = {
  title: 'CLI & Setup Docs · poképet',
  description: 'Install authentic Pokémon pets into OpenAI Codex on macOS, Linux, and Windows.',
};

export default function DocsPage() {
  return (
    <div className="container prose">
      <h1>CLI &amp; Codex Setup</h1>
      <p>
        <code>pokemon-codex-pet</code> downloads verified Pokémon sprite packages from the public
        manifest and installs them atomically into your local Codex pets folder.
      </p>

      <h2>Quick Install</h2>
      <pre className="code-block">
        {`# Install Snorlax (Codex v2 default: 1536×2288 with 16 look directions)
npx pokemon-codex-pet add snorlax

# Install the flagship trio at once
npx pokemon-codex-pet add snorlax gengar pikachu

# Install legacy v1 format (1536×1872)
npx pokemon-codex-pet add snorlax --v1 --force`}
      </pre>

      <h2>Commands</h2>
      <table className="spec-table">
        <thead>
          <tr>
            <th>Command</th>
            <th>Description</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><code>pokemon-codex-pet add &lt;slug...&gt;</code></td>
            <td>Download, verify SHA-256 + WebP header, and install into <code>~/.codex/pets/&lt;slug&gt;/</code>.</td>
          </tr>
          <tr>
            <td><code>pokemon-codex-pet list</code></td>
            <td>List all available Pokémon pets and supported v1/v2 formats.</td>
          </tr>
          <tr>
            <td><code>pokemon-codex-pet search &lt;query&gt;</code></td>
            <td>Search by name, slug, type, or Pokédex number (e.g. <code>143</code>).</td>
          </tr>
          <tr>
            <td><code>pokemon-codex-pet doctor</code></td>
            <td>Inspect every installed pet in <code>~/.codex/pets/</code> for schema &amp; dimension mismatches.</td>
          </tr>
          <tr>
            <td><code>pokemon-codex-pet remove &lt;slug...&gt;</code></td>
            <td>Cleanly uninstall a pet directory.</td>
          </tr>
        </tbody>
      </table>

      <h2>Where Pets Live</h2>
      <pre className="code-block">
        {`# macOS / Linux
~/.codex/pets/snorlax/
├── pet.json
└── spritesheet.webp

# Windows
%USERPROFILE%\\.codex\\pets\\snorlax\\`}
      </pre>
      <p>
        After installing, open Codex Desktop and select your Pokémon under{' '}
        <strong>Settings → Appearance → Pets</strong>. If Codex was already open, fully quit and
        restart it so newly added folders are rescanned. On Windows with WSL enabled, make sure
        files are installed to your Windows user profile path (use <code>--codex-home</code> if
        invoking from WSL).
      </p>

      <h2>Atlas Contract (v1 &amp; v2)</h2>
      <p>
        Every cell is <code>192×208</code> px across 8 columns (<code>1536</code> px wide), encoded
        as lossless RGBA WebP with zero RGB residue on transparent pixels. v1 uses 9 rows (
        <code>1536×1872</code>); v2 appends rows 9–10 (<code>1536×2288</code>) for 16 clockwise
        pointer look poses starting at <code>0°</code> (12 o&apos;clock / Up).
      </p>
      <table className="spec-table">
        <thead>
          <tr>
            <th>Row</th>
            <th>State</th>
            <th>Frames</th>
            <th>Role</th>
          </tr>
        </thead>
        <tbody>
          {CODEX_ANIMATION_ROWS.map((r) => (
            <tr key={r.state}>
              <td>{r.row}</td>
              <td><code>{r.state}</code></td>
              <td>{r.frames}</td>
              <td>{r.description}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Public Manifest API</h2>
      <p>
        The CLI reads <code>/api/manifest</code> — a public JSON catalog containing v1/v2 asset
        URLs, SHA-256 hashes, pixel scale factors, and per-sprite artist credits.
      </p>
    </div>
  );
}

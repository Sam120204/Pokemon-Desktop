'use client';

import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import {
  angleToLookPose,
  type CodexPetStateName,
  type ManifestPetEntry,
} from '@pokemon-desktop/core';
import { CopyCommandBox } from './CopyCommandBox';
import { SpritePlayer } from './SpritePlayer';

const DEMO_SCENARIOS: Array<{
  state: CodexPetStateName;
  label: string;
  terminalLine: string;
}> = [
  { state: 'waiting', label: 'waiting', terminalLine: '› waiting for next prompt...' },
  { state: 'running', label: 'working', terminalLine: '› running pnpm test... [2.4s]' },
  { state: 'review', label: 'review', terminalLine: '› reviewing diff in src/composer.ts' },
  { state: 'waving', label: 'done', terminalLine: '✓ all 14 checks passed' },
  { state: 'jumping', label: 'jump', terminalLine: '✓ deployed v2 spritesheet' },
  { state: 'failed', label: 'failed', terminalLine: '✗ build failed (exit code 1)' },
  { state: 'running-right', label: 'walk →', terminalLine: '› patrolling workspace...' },
  { state: 'idle', label: 'idle', terminalLine: '~/projects $ codex' },
];

function PetGalleryCard({ pet }: { pet: ManifestPetEntry }) {
  const [hovered, setHovered] = useState(false);
  const [copied, setCopied] = useState(false);
  const cmd = `npx pokemon-codex-pet add ${pet.id}`;
  const sheetUrl = pet.variants.v2?.spritesheetUrl ?? pet.variants.v1?.spritesheetUrl ?? '';

  async function copyCmd(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(cmd);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <article
      className="pet-card"
      id={`pet-card-${pet.id}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <Link href={`/pets/${pet.id}`} className="pet-card-stage">
        <span className="pet-dex-badge">#{String(pet.dexId).padStart(4, '0')}</span>
        <span className="pet-format-badge">
          {pet.variants.v2 && pet.variants.v1 ? 'v1 + v2' : pet.variants.v2 ? 'v2' : 'v1'}
        </span>
        {sheetUrl ? (
          <SpritePlayer
            spritesheetUrl={sheetUrl}
            state={hovered ? 'waving' : 'idle'}
            width={160}
            height={173}
            ariaLabel={`${pet.displayName} animated sprite`}
          />
        ) : null}
      </Link>
      <div className="pet-card-body">
        <div className="pet-card-head">
          <Link href={`/pets/${pet.id}`}>
            <h3 className="pet-card-name">{pet.displayName}</h3>
          </Link>
          <div className="type-tags">
            {pet.types.map((t) => (
              <span key={t} className="type-tag">
                {t}
              </span>
            ))}
          </div>
        </div>
        <p className="pet-card-desc">{pet.description}</p>
        <div className="pet-card-cmd">
          <code>$ {cmd}</code>
          <button
            type="button"
            className="mini-copy-btn"
            onClick={copyCmd}
            aria-label={`Copy install command for ${pet.displayName}`}
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
    </article>
  );
}

export function HomeClient({ pets }: { pets: ManifestPetEntry[] }) {
  const [heroSlug, setHeroSlug] = useState(pets[0]?.id ?? 'snorlax');
  const [demoIdx, setDemoIdx] = useState(0);
  const [pointerMode, setPointerMode] = useState(false);
  const [pointerAngle, setPointerAngle] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [selectedType, setSelectedType] = useState<string>('all');
  const stageRef = useRef<HTMLDivElement | null>(null);

  const heroPet = pets.find((p) => p.id === heroSlug) ?? pets[0];
  const scenario = DEMO_SCENARIOS[demoIdx] ?? DEMO_SCENARIOS[0];

  const allTypes = useMemo(() => {
    const set = new Set<string>();
    for (const p of pets) {
      for (const t of p.types) set.add(t.toLowerCase());
    }
    return ['all', ...Array.from(set)];
  }, [pets]);

  const filteredPets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pets.filter((p) => {
      const matchesType =
        selectedType === 'all' || p.types.some((t) => t.toLowerCase() === selectedType);
      if (!matchesType) return false;
      if (!q) return true;
      return (
        p.id.includes(q) ||
        p.displayName.toLowerCase().includes(q) ||
        String(p.dexId).includes(q.replace(/^#/, '')) ||
        p.types.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [pets, search, selectedType]);

  function handleStagePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!pointerMode || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    // Deadzone in center -> idle
    if (Math.hypot(dx, dy) < 26) {
      setPointerAngle(null);
      return;
    }
    // 0° = Up (12 o'clock), increasing clockwise
    const rad = Math.atan2(dx, -dy);
    const deg = ((rad * 180) / Math.PI + 360) % 360;
    setPointerAngle(deg);
  }

  const activePose = pointerMode && pointerAngle !== null ? angleToLookPose(pointerAngle) : null;
  const heroSheetUrl =
    heroPet?.variants.v2?.spritesheetUrl ?? heroPet?.variants.v1?.spritesheetUrl ?? '';

  return (
    <div className="container">
      <section className="hero">
        <div>
          <p className="hero-kicker">Authentic pixel art · Codex v1 &amp; v2</p>
          <h1 className="hero-title">Pokémon pets for Codex, one command away.</h1>
          <p className="hero-copy">
            Exact, ground-anchored Pokémon pixel art compiled directly from authentic multi-action
            sprite sheets — starting with Snorlax, Gengar, and Pikachu. Zero AI drift, zero blurry
            upscaling, instant install.
          </p>

          <div className="pet-tabs" role="tablist" aria-label="Featured Pokémon">
            {pets.slice(0, 6).map((p) => (
              <button
                key={p.id}
                type="button"
                role="tab"
                id={`hero-tab-${p.id}`}
                aria-selected={heroPet?.id === p.id}
                data-active={heroPet?.id === p.id}
                className="pet-tab"
                onClick={() => setHeroSlug(p.id)}
              >
                {p.displayName}
              </button>
            ))}
          </div>

          {heroPet ? (
            <CopyCommandBox
              id="hero-install-command"
              command={`npx pokemon-codex-pet add ${heroPet.id}`}
            />
          ) : null}

          <div className="hero-meta">
            <span>
              Installs to <code>~/.codex/pets/{heroPet?.id ?? 'snorlax'}</code>
            </span>
            <span>Works on macOS, Linux, Windows</span>
            <span>
              Supports <code>--v2</code> (16-angle look) &amp; <code>--v1</code>
            </span>
          </div>
        </div>

        <div className="terminal-card" id="hero-terminal-demo">
          <div className="terminal-topbar">
            <div className="terminal-dots" aria-hidden="true">
              <span className="terminal-dot" />
              <span className="terminal-dot" />
              <span className="terminal-dot" />
            </div>
            <span>
              {heroPet?.displayName ?? 'Snorlax'} ·{' '}
              {pointerMode
                ? activePose
                  ? `v2 look ${activePose.angleDeg}° (${activePose.compass})`
                  : 'v2 look (move cursor)'
                : `row: ${scenario.state}`}
            </span>
          </div>

          <div
            ref={stageRef}
            className="terminal-stage"
            onPointerMove={handleStagePointerMove}
            onPointerLeave={() => setPointerAngle(null)}
          >
            {heroSheetUrl ? (
              <SpritePlayer
                spritesheetUrl={heroSheetUrl}
                state={scenario.state}
                lookAngleDeg={pointerMode ? pointerAngle : null}
                width={192}
                height={208}
                ariaLabel={`${heroPet?.displayName ?? 'Snorlax'} live Codex preview`}
              />
            ) : null}
          </div>

          <div className="terminal-log">
            <span>{scenario.terminalLine}</span>
            <span style={{ color: '#6b7785' }}>v2 · 1536×2288</span>
          </div>

          <div className="terminal-controls">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {DEMO_SCENARIOS.map((sc, i) => (
                <button
                  key={sc.state}
                  type="button"
                  className="chip-btn"
                  data-active={!pointerMode && demoIdx === i}
                  onClick={() => {
                    setPointerMode(false);
                    setDemoIdx(i);
                  }}
                >
                  {sc.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              id="hero-pointer-look-toggle"
              className="chip-btn"
              data-active={pointerMode}
              onClick={() => setPointerMode((v) => !v)}
            >
              360° Look
            </button>
          </div>
        </div>
      </section>

      <section className="section" id="gallery">
        <div className="section-header">
          <div>
            <h2 className="section-title">Gallery</h2>
            <p className="section-sub">
              {filteredPets.length} authentic Pokémon {filteredPets.length === 1 ? 'pet' : 'pets'}{' '}
              ready to install. Hover any card to wave, or click to inspect all 9 states &amp; v2
              pointer tracking.
            </p>
          </div>
        </div>

        <div className="toolbar">
          <input
            id="gallery-search"
            type="search"
            className="search-input"
            placeholder="Search by name, #dex, or type (e.g. snorlax, 94, electric)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search Pokémon pets"
          />
          <div className="filter-group" role="group" aria-label="Filter by Pokémon type">
            {allTypes.map((t) => (
              <button
                key={t}
                type="button"
                className="filter-btn"
                data-active={selectedType === t}
                onClick={() => setSelectedType(t)}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="gallery-grid">
          {filteredPets.map((pet) => (
            <PetGalleryCard key={pet.id} pet={pet} />
          ))}
        </div>
      </section>
    </div>
  );
}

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
  duration: string;
}> = [
  { state: 'waiting', label: 'waiting', terminalLine: 'waiting for next prompt...', duration: '[idle]' },
  { state: 'running', label: 'working', terminalLine: 'generating tests...', duration: '[2.4s]' },
  { state: 'review', label: 'review', terminalLine: 'reviewing composer diff...', duration: '[1.1s]' },
  { state: 'waving', label: 'done', terminalLine: 'all checks passed', duration: '[0.8s]' },
  { state: 'jumping', label: 'jump', terminalLine: 'deployed v2 spritesheet', duration: '[0.4s]' },
  { state: 'failed', label: 'failed', terminalLine: 'build failed (exit 1)', duration: '[0.2s]' },
  { state: 'running-right', label: 'walk →', terminalLine: 'patrolling workspace...', duration: '[1.6s]' },
  { state: 'idle', label: 'idle', terminalLine: 'ready for instructions', duration: '[v2]' },
];

function PetGalleryCard({ pet }: { pet: ManifestPetEntry }) {
  const [hovered, setHovered] = useState(false);
  const [copied, setCopied] = useState(false);
  const cmd = `npx pokemon-codex-pet add ${pet.id}`;
  const sheetUrl = pet.variants.v2?.spritesheetUrl ?? pet.variants.v1?.spritesheetUrl ?? '';

  async function copyCmd() {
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
      <Link href={`/pets/${pet.id}`} className="pet-card-top">
        <div className="pet-card-stage">
          <span className="pet-dex-badge">#{String(pet.dexId).padStart(4, '0')}</span>
          <span className="pet-format-badge">
            {pet.variants.v2 && pet.variants.v1 ? 'v1 + v2' : pet.variants.v2 ? 'v2' : 'v1'}
          </span>
          {sheetUrl ? (
            <SpritePlayer
              spritesheetUrl={sheetUrl}
              state={hovered ? 'waving' : 'idle'}
              width={192}
              height={208}
              ariaLabel={`${pet.displayName} animated sprite`}
            />
          ) : null}
        </div>
        <div className="pet-card-meta">
          <h3 className="pet-card-name">{pet.displayName}</h3>
          <div className="pet-card-types">
            {pet.types.map((t) => (
              <span key={t} className="type-tag">
                {t}
              </span>
            ))}
          </div>
          <p className="pet-card-desc">{pet.description}</p>
        </div>
      </Link>

      <div className="pet-card-footer">
        <button
          type="button"
          className="card-copy-bar"
          data-copied={copied}
          onClick={copyCmd}
          aria-label={`Copy install command for ${pet.displayName}`}
        >
          <code>
            <span className="cmd-prompt">$ </span>
            {cmd}
          </code>
          <span className="card-copy-label">{copied ? 'COPIED' : 'COPY'}</span>
        </button>
      </div>
    </article>
  );
}

export function HomeClient({ pets }: { pets: ManifestPetEntry[] }) {
  const [heroSlug, setHeroSlug] = useState(pets[0]?.id ?? 'snorlax');
  const [demoIdx, setDemoIdx] = useState(1);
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
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    if (Math.hypot(dx, dy) < 28) {
      setPointerAngle(null);
      return;
    }
    const deg = ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360;
    setPointerAngle(deg);
  }

  const activePose = pointerMode && pointerAngle !== null ? angleToLookPose(pointerAngle) : null;
  const heroSheetUrl =
    heroPet?.variants.v2?.spritesheetUrl ?? heroPet?.variants.v1?.spritesheetUrl ?? '';

  return (
    <>
      <div className="hero-wrap">
        <div className="container">
          <section className="hero">
            <div>
              <p className="hero-eyebrow">pokémon pets, one command away</p>
              <h1 className="hero-title">
                Animated Pokémon pets for{' '}
                <span className="hero-title-accent">Codex.</span>
              </h1>
              <p className="hero-copy">
                Authentic high-res Gen 5 pixel-art companions that live beside your desktop during
                long Codex runs. Browse, preview all 9 states + 360° v2 look poses, and install in a
                single command.
              </p>

              <div className="hero-pet-pills" role="tablist" aria-label="Preview Pokémon in terminal">
                {pets.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    role="tab"
                    id={`hero-tab-${p.id}`}
                    aria-selected={heroPet?.id === p.id}
                    data-active={heroPet?.id === p.id}
                    className="hero-pet-pill"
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
                <span>Codex v1 &amp; v2 ready</span>
              </div>
            </div>

            <div className="terminal-card" id="hero-terminal-demo">
              <div className="terminal-topbar">
                <div className="terminal-dots" aria-hidden="true">
                  <span className="dot-r" />
                  <span className="dot-y" />
                  <span className="dot-g" />
                </div>
                <span>~/projects $ codex</span>
              </div>

              <div
                ref={stageRef}
                className="terminal-stage"
                style={{ cursor: pointerMode ? 'crosshair' : 'default' }}
                onPointerMove={handleStagePointerMove}
                onPointerLeave={() => setPointerAngle(null)}
              >
                {heroSheetUrl ? (
                  <SpritePlayer
                    spritesheetUrl={heroSheetUrl}
                    state={scenario.state}
                    lookAngleDeg={pointerMode ? pointerAngle : null}
                    width={240}
                    height={260}
                    ariaLabel={`${heroPet?.displayName ?? 'Snorlax'} live Codex preview`}
                  />
                ) : null}
              </div>

              <div className="terminal-status">
                <span>
                  <span className="terminal-status-arrow">›</span>
                  {pointerMode
                    ? activePose
                      ? `look ${activePose.angleDeg}° (${activePose.compass})`
                      : 'move cursor around pet...'
                    : scenario.terminalLine}
                </span>
                <span style={{ opacity: 0.65 }}>{scenario.duration}</span>
              </div>

              <div className="terminal-controls">
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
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
        </div>
      </div>

      <section className="gallery-section" id="gallery">
        <div className="container">
          <div className="section-header">
            <div>
              <h2 className="section-title">Gallery</h2>
              <p className="section-sub">
                {filteredPets.length} authentic Pokémon {filteredPets.length === 1 ? 'pet' : 'pets'}{' '}
                ready to install.
              </p>
            </div>
          </div>

          <div className="toolbar">
            <input
              id="gallery-search"
              type="search"
              className="search-input"
              placeholder="Search Pokémon (snorlax, charizard, greninja, 94...)"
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
        </div>
      </section>
    </>
  );
}

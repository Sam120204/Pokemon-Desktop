'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  CODEX_ANIMATION_ROWS,
  type CodexPetStateName,
  type ManifestPetEntry,
} from '@pokemon-desktop/core';
import { CopyCommandBox } from './CopyCommandBox';
import { SpritePlayer } from './SpritePlayer';

export function HomeClient({ pets }: { pets: ManifestPetEntry[] }) {
  const [selectedId, setSelectedId] = useState(pets[0]?.id ?? '');
  const [petState, setPetState] = useState<CodexPetStateName>('idle');
  const [search, setSearch] = useState('');
  const [selectedType, setSelectedType] = useState('all');

  const allTypes = useMemo(
    () => ['all', ...Array.from(new Set(pets.flatMap((p) => p.types))).sort()],
    [pets],
  );

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase().replace(/^#/, '');
    return pets.filter(
      (p) =>
        (selectedType === 'all' || p.types.includes(selectedType)) &&
        (!q ||
          p.displayName.toLowerCase().includes(q) ||
          (p.dexId > 0 && String(p.dexId).padStart(4, '0').includes(q)) ||
          p.types.some((t) => t.includes(q))),
    );
  }, [pets, search, selectedType]);

  const selected = visible.find((p) => p.id === selectedId) ?? visible[0];

  return (
    <div className="container home">
      <div className="home-head">
        <h1 className="home-title">Pick a pet for your desktop</h1>
        <p className="home-sub">
          {pets.length} pixel companions that sit beside Codex while it works.
        </p>
      </div>

      <div className="toolbar">
        <input
          id="gallery-search"
          type="search"
          className="search-input"
          placeholder="Name, type or number"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search pets"
        />
        <select
          id="gallery-type"
          className="search-input type-select"
          value={selectedType}
          onChange={(e) => setSelectedType(e.target.value)}
          aria-label="Filter by type"
        >
          {allTypes.map((t) => (
            <option key={t} value={t}>
              {t === 'all' ? 'All types' : t[0].toUpperCase() + t.slice(1)}
            </option>
          ))}
        </select>
      </div>

      <div className="home-grid">
        <section className="board" id="gallery" aria-label="Pets">
          {visible.map((pet) => (
            <button
              key={pet.id}
              type="button"
              id={`pet-${pet.id}`}
              className="board-pet"
              aria-pressed={pet.id === selected?.id}
              onClick={() => setSelectedId(pet.id)}
            >
              <img src={pet.previewUrl} alt="" width={192} height={208} draggable={false} />
              <span>{pet.displayName}</span>
            </button>
          ))}
          {visible.length === 0 ? (
            <div className="board-empty">
              <p>No pets match that search.</p>
              <button
                type="button"
                className="secondary-btn"
                onClick={() => {
                  setSearch('');
                  setSelectedType('all');
                }}
              >
                Show all pets
              </button>
            </div>
          ) : null}
        </section>

        {selected ? (
          <aside className="picker" aria-live="polite">
            <div className="picker-pet">
              <SpritePlayer
                spritesheetUrl={
                  selected.variants.v2?.spritesheetUrl ?? selected.variants.v1?.spritesheetUrl ?? ''
                }
                state={petState}
                ariaLabel={`${selected.displayName}, ${petState}`}
              />
            </div>
            <div className="state-row" role="group" aria-label="Preview a state">
              {CODEX_ANIMATION_ROWS.map((row) => (
                <button
                  key={row.state}
                  type="button"
                  aria-pressed={petState === row.state}
                  onClick={() => setPetState(row.state)}
                >
                  {row.label}
                </button>
              ))}
            </div>
            <div className="picker-heading">
              <h2>{selected.displayName}</h2>
              {selected.dexId ? <span>#{String(selected.dexId).padStart(4, '0')}</span> : null}
            </div>
            <div className="picker-types">
              {selected.types.map((t) => (
                <span key={t} className="type-tag" data-type={t}>
                  {t}
                </span>
              ))}
            </div>
            <p className="picker-desc">{selected.description}</p>
            <CopyCommandBox
              id="install-command"
              command={`npx pokemon-codex-pet add ${selected.id}`}
            />
            <Link href={`/pets/${selected.id}`} className="primary-btn" id="open-pet">
              Open pet page
            </Link>
          </aside>
        ) : null}
      </div>
    </div>
  );
}

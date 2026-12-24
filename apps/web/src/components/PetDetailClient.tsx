'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import {
  CODEX_ANIMATION_ROWS,
  angleToLookPose,
  type CodexPetStateName,
  type ManifestPetEntry,
  type SpriteContractVersion,
} from '@pokemon-desktop/core';
import { CopyCommandBox } from './CopyCommandBox';
import { SpritePlayer } from './SpritePlayer';

export function PetDetailClient({ pet }: { pet: ManifestPetEntry }) {
  const [version, setVersion] = useState<SpriteContractVersion>(pet.variants.v2 ? 2 : 1);
  const [state, setState] = useState<CodexPetStateName>('idle');
  const [surface, setSurface] = useState<'dark' | 'light' | 'checker'>('dark');
  const [pointerMode, setPointerMode] = useState(false);
  const [pointerAngle, setPointerAngle] = useState<number | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const variant = version === 2 ? pet.variants.v2 ?? pet.variants.v1! : pet.variants.v1 ?? pet.variants.v2!;
  const cliCmd =
    version === 1
      ? `npx pokemon-codex-pet add ${pet.id} --v1`
      : `npx pokemon-codex-pet add ${pet.id}`;

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!pointerMode || version !== 2 || !stageRef.current) return;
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

  const pose = pointerMode && version === 2 && pointerAngle !== null ? angleToLookPose(pointerAngle) : null;

  return (
    <div className="container">
      <div style={{ marginBottom: 18 }}>
        <Link href="/" style={{ fontSize: '0.88rem', color: 'var(--ink-muted)' }}>
          ← Back to Gallery
        </Link>
      </div>

      <div className="detail-grid">
        <div className="stage-panel">
          <div
            ref={stageRef}
            className="stage-canvas-wrap"
            data-surface={surface}
            onPointerMove={handlePointerMove}
            onPointerLeave={() => setPointerAngle(null)}
            style={{ cursor: pointerMode && version === 2 ? 'crosshair' : 'default' }}
          >
            <SpritePlayer
              spritesheetUrl={variant.spritesheetUrl}
              state={state}
              lookAngleDeg={pointerMode && version === 2 ? pointerAngle : null}
              width={216}
              height={234}
              ariaLabel={`${pet.displayName} ${state} animation`}
            />
            <span className="stage-overlay-label">
              {pointerMode && version === 2
                ? pose
                  ? `v2 look · ${pose.angleDeg}° (${pose.compass})`
                  : 'Move cursor around sprite for 16-angle v2 look'
                : `state: ${state}`}
            </span>
          </div>

          <div className="stage-controls">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <strong style={{ fontSize: '0.86rem' }}>Animation States (Rows 0–8)</strong>
              <div style={{ display: 'flex', gap: 6 }}>
                {(['dark', 'light', 'checker'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    className="filter-btn"
                    data-active={surface === s}
                    onClick={() => setSurface(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div className="state-grid">
              {CODEX_ANIMATION_ROWS.map((row) => (
                <button
                  key={row.state}
                  type="button"
                  id={`state-btn-${row.state}`}
                  className="state-btn"
                  data-active={!pointerMode && state === row.state}
                  onClick={() => {
                    setPointerMode(false);
                    setState(row.state);
                  }}
                >
                  {row.label} ({row.frames}f)
                </button>
              ))}
              {pet.variants.v2 ? (
                <button
                  type="button"
                  id="detail-pointer-look-btn"
                  className="state-btn"
                  data-active={pointerMode && version === 2}
                  onClick={() => {
                    setVersion(2);
                    setPointerMode((v) => !v);
                  }}
                >
                  360° Pointer Look (16f)
                </button>
              ) : null}
            </div>
          </div>
        </div>

        <div className="info-panel">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
              <span className="type-tag">#{String(pet.dexId).padStart(4, '0')}</span>
              <span className="type-tag">Gen {pet.generation}</span>
              {pet.types.map((t) => (
                <span key={t} className="type-tag">
                  {t}
                </span>
              ))}
            </div>
            <h1 style={{ margin: '0 0 8px', fontSize: '2.1rem', letterSpacing: '-0.03em' }}>
              {pet.displayName}
            </h1>
            <p style={{ margin: 0, color: 'var(--ink-muted)' }}>{pet.description}</p>
          </div>

          <div className="panel-card">
            <h2>1. Fast CLI Install</h2>
            <div className="pet-tabs" style={{ marginBottom: 12 }}>
              {pet.variants.v2 ? (
                <button
                  type="button"
                  className="pet-tab"
                  data-active={version === 2}
                  onClick={() => setVersion(2)}
                >
                  Codex v2 (1536×2288)
                </button>
              ) : null}
              {pet.variants.v1 ? (
                <button
                  type="button"
                  className="pet-tab"
                  data-active={version === 1}
                  onClick={() => {
                    setPointerMode(false);
                    setVersion(1);
                  }}
                >
                  Codex v1 (1536×1872)
                </button>
              ) : null}
            </div>

            <CopyCommandBox id="detail-install-cmd" command={cliCmd} />

            <div className="btn-row">
              {variant.zipUrl ? (
                <a href={variant.zipUrl} download className="primary-btn" id="detail-download-zip">
                  Download v{version} ZIP
                </a>
              ) : null}
              <a
                href={variant.spritesheetUrl}
                target="_blank"
                rel="noreferrer"
                className="secondary-btn"
              >
                Inspect Raw WebP
              </a>
            </div>
          </div>

          <div className="panel-card">
            <h3>Package &amp; Attribution</h3>
            <table className="spec-table" style={{ margin: 0 }}>
              <tbody>
                <tr>
                  <th>Contract</th>
                  <td>
                    v{variant.spriteVersionNumber} ({variant.width}×{variant.height} px ·{' '}
                    {(variant.bytes / 1024).toFixed(1)} KB lossless WebP)
                  </td>
                </tr>
                <tr>
                  <th>Pixel Scale</th>
                  <td>{pet.scaleFactor ?? 4}× integer nearest-neighbor (ground-anchored)</td>
                </tr>
                <tr>
                  <th>Sprite Source</th>
                  <td>PMDCollab/SpriteCollab</td>
                </tr>
                <tr>
                  <th>Credits</th>
                  <td>{pet.credits.join(', ')}</td>
                </tr>
                <tr>
                  <th>SHA-256</th>
                  <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.74rem', wordBreak: 'break-all' }}>
                    {variant.sha256.spritesheet}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

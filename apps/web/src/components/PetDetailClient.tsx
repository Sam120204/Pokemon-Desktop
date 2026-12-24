'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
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
  const [installMode, setInstallMode] = useState<'npx' | 'local'>('local');
  const [state, setState] = useState<CodexPetStateName>('idle');
  const [surface, setSurface] = useState<'checker' | 'dark' | 'light'>('checker');
  const [pointerMode, setPointerMode] = useState(false);
  const [pointerAngle, setPointerAngle] = useState<number | null>(null);
  const [walking, setWalking] = useState(false);
  const [walkX, setWalkX] = useState(0);
  const [dragPos, setDragPos] = useState({ x: 0, y: 0 });
  const [dragState, setDragState] = useState<CodexPetStateName | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    lastX: number;
    lastY: number;
  } | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const variant =
    version === 2 ? pet.variants.v2 ?? pet.variants.v1! : pet.variants.v1 ?? pet.variants.v2!;

  const cliCmd =
    installMode === 'local'
      ? version === 1
        ? `node packages/cli/dist/bin.js add ${pet.id} --v1 --registry ./catalog/manifest.json --force`
        : `node packages/cli/dist/bin.js add ${pet.id} --registry ./catalog/manifest.json --force`
      : version === 1
        ? `npx pokemon-codex-pet add ${pet.id} --v1`
        : `npx pokemon-codex-pet add ${pet.id}`;

  useEffect(() => {
    if (!walking) {
      setWalkX(0);
      return;
    }
    setPointerMode(false);
    setDragPos({ x: 0, y: 0 });
    setState('running-right');
    setWalkX(90);

    let dir: 'right' | 'left' = 'right';
    const interval = window.setInterval(() => {
      if (dir === 'right') {
        dir = 'left';
        setState('running-left');
        setWalkX(-90);
      } else {
        dir = 'right';
        setState('running-right');
        setWalkX(90);
      }
    }, 1400);

    return () => window.clearInterval(interval);
  }, [walking]);

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (pointerMode && version === 2) return;
    setWalking(false);
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: dragPos.x,
      originY: dragPos.y,
      lastX: e.clientX,
      lastY: e.clientY,
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (dragRef.current && dragRef.current.pointerId === e.pointerId) {
      const nextX = Math.max(-130, Math.min(130, dragRef.current.originX + (e.clientX - dragRef.current.startX)));
      const nextY = Math.max(-50, Math.min(40, dragRef.current.originY + (e.clientY - dragRef.current.startY)));
      const stepX = e.clientX - dragRef.current.lastX;
      const stepY = e.clientY - dragRef.current.lastY;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
      setDragPos({ x: nextX, y: nextY });

      if (Math.abs(stepX) > 2 || Math.abs(stepY) > 2) {
        if (Math.abs(stepY) > Math.abs(stepX) * 1.15) {
          setDragState('jumping');
        } else if (stepX > 0) {
          setDragState('running-right');
        } else if (stepX < 0) {
          setDragState('running-left');
        }
      }
      return;
    }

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

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (dragRef.current && dragRef.current.pointerId === e.pointerId) {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      dragRef.current = null;
      setDragState(null);
    }
  }

  const activeState = dragState ?? state;
  const pose =
    pointerMode && version === 2 && pointerAngle !== null ? angleToLookPose(pointerAngle) : null;
  const isMoved = dragPos.x !== 0 || dragPos.y !== 0;

  return (
    <div className="container detail-page">
      <Link href="/" className="back-link">
        ← All pets
      </Link>

      <div className="detail-top-grid">
        <article className="showcase-card">
          <p className="eyebrow-mono">
            id / {pet.id} · {pet.dexId ? `#${String(pet.dexId).padStart(4, '0')} · ` : ''}{pet.types.join(' / ')}
          </p>
          <h1 className="detail-title">{pet.displayName}</h1>
          <p className="detail-desc">{pet.description}</p>

          <div
            ref={stageRef}
            className="detail-stage"
            data-surface={surface}
            style={{
              cursor: pointerMode && version === 2 ? 'crosshair' : dragState ? 'grabbing' : 'grab',
              touchAction: 'none',
            }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onPointerLeave={() => {
              if (!dragRef.current) setPointerAngle(null);
            }}
          >
            <div
              className="walk-mover"
              style={{
                transform: walking
                  ? `translateX(${walkX}px)`
                  : `translate3d(${dragPos.x}px, ${dragPos.y}px, 0)`,
                transition: dragState ? 'none' : undefined,
              }}
            >
              <SpritePlayer
                spritesheetUrl={variant.spritesheetUrl}
                state={activeState}
                lookAngleDeg={pointerMode && version === 2 ? pointerAngle : null}
                width={268}
                height={291}
                ariaLabel={`${pet.displayName} ${activeState} animation`}
              />
            </div>

            <span className="stage-badge">
              {pointerMode && version === 2
                ? pose
                  ? `looking ${pose.angleDeg}° (${pose.compass})`
                  : 'move the pointer around the pet'
                : dragState
                  ? `dragging · ${dragState}`
                  : `state: ${state}`}
            </span>
          </div>

          <div className="stage-toolbar">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button
                type="button"
                id="take-for-walk-btn"
                className="secondary-btn"
                onClick={() => setWalking((w) => !w)}
              >
                {walking ? 'Stop walking' : 'Take it for a walk'}
              </button>
              {pet.variants.v2 ? (
                <button
                  type="button"
                  id="detail-pointer-look-btn"
                  className="secondary-btn"
                  style={
                    pointerMode && version === 2
                      ? { borderColor: 'var(--primary)', color: 'var(--primary)' }
                      : undefined
                  }
                  onClick={() => {
                    setWalking(false);
                    setVersion(2);
                    setPointerMode((v) => !v);
                  }}
                >
                  Follow my pointer
                </button>
              ) : null}
              {isMoved ? (
                <button
                  type="button"
                  id="reset-pet-pos-btn"
                  className="secondary-btn"
                  onClick={() => setDragPos({ x: 0, y: 0 })}
                >
                  Reset position
                </button>
              ) : null}
            </div>

            <div className="pill-toggle" role="group" aria-label="Stage backdrop">
              {(['checker', 'dark', 'light'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  data-active={surface === s}
                  onClick={() => setSurface(s)}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </article>

        <aside className="install-aside">
          <div>
            <p className="eyebrow-mono">Install</p>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--muted-foreground)' }}>
              Adds {pet.displayName} directly to <code>~/.codex/pets/{pet.id}/</code>.
            </p>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <div className="pill-toggle" role="group" aria-label="Atlas format">
              {pet.variants.v2 ? (
                <button
                  type="button"
                  data-active={version === 2}
                  onClick={() => setVersion(2)}
                >
                  Codex v2
                </button>
              ) : null}
              {pet.variants.v1 ? (
                <button
                  type="button"
                  data-active={version === 1}
                  onClick={() => {
                    setPointerMode(false);
                    setVersion(1);
                  }}
                >
                  Codex v1
                </button>
              ) : null}
            </div>

            <div className="pill-toggle" role="group" aria-label="Install mode">
              <button
                type="button"
                data-active={installMode === 'local'}
                onClick={() => setInstallMode('local')}
              >
                Local repo
              </button>
              <button
                type="button"
                data-active={installMode === 'npx'}
                onClick={() => setInstallMode('npx')}
              >
                npx CLI
              </button>
            </div>
          </div>

          <CopyCommandBox id="detail-install-cmd" command={cliCmd} />

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {variant.zipUrl ? (
              <a href={variant.zipUrl} download className="primary-btn" id="detail-download-zip">
                ↓ Download v{version} .zip
              </a>
            ) : null}
            <a
              href={variant.spritesheetUrl}
              download={`${pet.id}-v${version}-spritesheet.webp`}
              className="secondary-btn"
            >
              ↓ Raw WebP
            </a>
          </div>

          <div className="meta-trio">
            <div className="meta-box">
              <div className="meta-box-label">Format</div>
              <div className="meta-box-value">v{variant.spriteVersionNumber}</div>
            </div>
            <div className="meta-box">
              <div className="meta-box-label">Atlas</div>
              <div className="meta-box-value">
                {variant.width}×{variant.height}
              </div>
            </div>
            <div className="meta-box">
              <div className="meta-box-label">Size</div>
              <div className="meta-box-value">{(variant.bytes / 1024).toFixed(1)} KB</div>
            </div>
          </div>

          <div style={{ fontSize: '0.78rem', color: 'var(--muted-foreground)', display: 'grid', gap: 6 }}>
            <div>
              <strong style={{ color: 'var(--foreground)' }}>Scale:</strong> {pet.scaleFactor ?? 3}×
              integer nearest-neighbor
            </div>
            <div>
              <strong style={{ color: 'var(--foreground)' }}>Credits:</strong>{' '}
              {pet.credits.join(', ')}
            </div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem', wordBreak: 'break-all' }}>
              sha256: {variant.sha256.spritesheet}
            </div>
          </div>
        </aside>
      </div>

      <section className="states-panel">
        <div className="states-panel-head">
          <div>
            <p className="eyebrow-mono" style={{ marginBottom: 4 }}>
              States
            </p>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--muted-foreground)' }}>
              {pet.posedStates?.length === CODEX_ANIMATION_ROWS.length
                ? 'Every state has hand-drawn custom artwork.'
                : pet.posedStates?.length
                  ? `${pet.posedStates.length} of ${CODEX_ANIMATION_ROWS.length} states use custom folders; the rest use animated poses & props.`
                  : 'All 9 states are animated with distinct poses and props (coding laptop, magnifying glass, sleep, jump, walk, and more).'}
            </p>
          </div>
          <a
            href={variant.spritesheetUrl}
            target="_blank"
            rel="noreferrer"
            className="secondary-btn"
          >
            ↓ Sheet
          </a>
        </div>

        <div className="states-tile-grid">
          {CODEX_ANIMATION_ROWS.map((row) => (
            <button
              key={row.state}
              type="button"
              id={`state-btn-${row.state}`}
              className="state-tile"
              data-active={!pointerMode && !walking && state === row.state}
              onClick={() => {
                setWalking(false);
                setPointerMode(false);
                setState(row.state);
              }}
            >
              <SpritePlayer
                spritesheetUrl={variant.spritesheetUrl}
                state={row.state}
                width={115}
                height={125}
                ariaLabel={`${pet.displayName} ${row.label}`}
              />
              <span className="state-tile-label">{row.label}</span>
              <span className="state-tile-sub">
                row {row.row} · {row.frames}f
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

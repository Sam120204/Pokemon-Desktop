'use client';

import { useEffect, useRef } from 'react';
import {
  CELL_HEIGHT,
  CELL_WIDTH,
  angleToLookPose,
  getRowSpec,
  type CodexPetStateName,
} from '@pokemon-desktop/core';

export interface SpritePlayerProps {
  spritesheetUrl: string;
  state: CodexPetStateName;
  /** When non-null, renders the matching v2 clockwise look pose (0° = North) */
  lookAngleDeg?: number | null;
  width?: number;
  height?: number;
  paused?: boolean;
  ariaLabel?: string;
}

export function SpritePlayer({
  spritesheetUrl,
  state,
  lookAngleDeg = null,
  width = CELL_WIDTH,
  height = CELL_HEIGHT,
  paused = false,
  ariaLabel = 'Animated Pokémon Codex pet preview',
}: SpritePlayerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const frameIndexRef = useRef(0);

  useEffect(() => {
    let active = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = spritesheetUrl;
    img.onload = () => {
      if (!active) return;
      imgRef.current = img;
    };
    return () => {
      active = false;
    };
  }, [spritesheetUrl]);

  useEffect(() => {
    frameIndexRef.current = 0;
  }, [state, spritesheetUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let timerId: number | null = null;
    let rafId: number | null = null;
    let cancelled = false;

    const drawCell = (row: number, col: number) => {
      const img = imgRef.current;
      if (!img || !img.complete || img.naturalWidth === 0) return;

      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const sx = col * CELL_WIDTH;
      const sy = row * CELL_HEIGHT;
      // Guard against v1 image when lookAngleDeg is set
      if (sy + CELL_HEIGHT > img.naturalHeight) return;

      ctx.drawImage(
        img,
        sx,
        sy,
        CELL_WIDTH,
        CELL_HEIGHT,
        0,
        0,
        canvas.width,
        canvas.height,
      );
    };

    const tick = () => {
      if (cancelled) return;
      const img = imgRef.current;
      if (!img || !img.complete || img.naturalWidth === 0) {
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      if (lookAngleDeg !== null && lookAngleDeg !== undefined) {
        const pose = angleToLookPose(lookAngleDeg);
        drawCell(pose.row, pose.col);
        return;
      }

      const rowSpec = getRowSpec(state);
      const col = frameIndexRef.current % rowSpec.frames;
      drawCell(rowSpec.row, col);

      if (paused) return;

      const delay = rowSpec.timingsMs[col] ?? 150;
      frameIndexRef.current = (col + 1) % rowSpec.frames;
      timerId = window.setTimeout(tick, delay);
    };

    tick();

    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [spritesheetUrl, state, lookAngleDeg, paused]);

  return (
    <canvas
      ref={canvasRef}
      width={CELL_WIDTH}
      height={CELL_HEIGHT}
      style={{ width, height }}
      className="pixel-art"
      role="img"
      aria-label={ariaLabel}
    />
  );
}

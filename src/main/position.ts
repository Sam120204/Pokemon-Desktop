export interface Point {
  x: number;
  y: number;
}

export interface Rect extends Point {
  width: number;
  height: number;
}

const MARGIN = 24;

/** Bottom-right corner of the usable screen, where the pet first shows up. */
export function homePosition(area: Rect, size: number): Point {
  return clampToArea(
    {
      x: area.x + area.width - size - MARGIN,
      y: area.y + area.height - size - MARGIN,
    },
    area,
    size,
  );
}

/** Keeps the whole pet inside the usable screen, so it can't get lost. */
export function clampToArea(point: Point, area: Rect, size: number): Point {
  const maxX = Math.max(area.x, area.x + area.width - size);
  const maxY = Math.max(area.y, area.y + area.height - size);
  return {
    x: Math.round(Math.min(Math.max(point.x, area.x), maxX)),
    y: Math.round(Math.min(Math.max(point.y, area.y), maxY)),
  };
}

export interface Step extends Point {
  facing: 1 | -1;
}

/** One walking step. The pet turns around when it reaches a screen edge. */
export function walkStep(
  from: Point,
  facing: 1 | -1,
  speed: number,
  area: Rect,
  size: number,
): Step {
  const target = { x: from.x + facing * speed, y: from.y };
  const next = clampToArea(target, area, size);
  return {
    ...next,
    facing: next.x === target.x ? facing : facing === 1 ? -1 : 1,
  };
}

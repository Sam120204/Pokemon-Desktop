import { describe, expect, test } from 'vitest';
import { clampToArea, homePosition, walkStep } from '../src/main/position';

const area = { x: 0, y: 25, width: 1000, height: 700 };

describe('homePosition', () => {
  test('starts in the bottom-right corner with a margin', () => {
    expect(homePosition(area, 160)).toEqual({ x: 816, y: 541 });
  });
});

describe('clampToArea', () => {
  test('leaves a position that already fits alone', () => {
    expect(clampToArea({ x: 300, y: 200 }, area, 160)).toEqual({
      x: 300,
      y: 200,
    });
  });

  test('pulls the pet back from every edge', () => {
    expect(clampToArea({ x: -50, y: 0 }, area, 160)).toEqual({ x: 0, y: 25 });
    expect(clampToArea({ x: 5000, y: 5000 }, area, 160)).toEqual({
      x: 840,
      y: 565,
    });
  });

  test('handles a monitor to the left of the main one', () => {
    const left = { x: -1920, y: 0, width: 1920, height: 1080 };
    expect(clampToArea({ x: -3000, y: 10 }, left, 160)).toEqual({
      x: -1920,
      y: 10,
    });
  });

  test('pins to the corner when the screen is smaller than the pet', () => {
    const tiny = { x: 10, y: 10, width: 100, height: 100 };
    expect(clampToArea({ x: 50, y: 50 }, tiny, 160)).toEqual({ x: 10, y: 10 });
  });
});

describe('walkStep', () => {
  test('moves in the direction the pet faces', () => {
    expect(walkStep({ x: 300, y: 200 }, 1, 3, area, 160)).toEqual({
      x: 303,
      y: 200,
      facing: 1,
    });
  });

  test('turns around at both edges', () => {
    expect(walkStep({ x: 839, y: 200 }, 1, 3, area, 160)).toEqual({
      x: 840,
      y: 200,
      facing: -1,
    });
    expect(walkStep({ x: 1, y: 200 }, -1, 3, area, 160)).toEqual({
      x: 0,
      y: 200,
      facing: 1,
    });
  });
});

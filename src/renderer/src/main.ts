import type { PetApi } from '../../preload';

declare global {
  interface Window {
    pet: PetApi;
  }
}

/** Movement, in pixels, before a press counts as a drag instead of a click. */
const DRAG_THRESHOLD = 4;
const HOP_MS = 500;

const element = document.querySelector<SVGSVGElement>('#pet');
if (!element) throw new Error('The pet is missing from index.html');
const pet = element;

let press: { x: number; y: number; dragging: boolean } | null = null;

function hop(): void {
  pet.classList.add('hopping');
  setTimeout(() => pet.classList.remove('hopping'), HOP_MS);
}

function release(): void {
  if (press?.dragging) window.pet.dragEnd();
  press = null;
}

pet.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  pet.setPointerCapture(event.pointerId);
  press = { x: event.screenX, y: event.screenY, dragging: false };
});

pet.addEventListener('pointermove', (event) => {
  if (!press) return;
  if (!press.dragging) {
    const moved = Math.hypot(event.screenX - press.x, event.screenY - press.y);
    if (moved < DRAG_THRESHOLD) return;
    press.dragging = true;
    window.pet.dragStart();
  }
  window.pet.dragMove();
});

pet.addEventListener('pointerup', () => {
  if (press && !press.dragging) hop();
  release();
});
pet.addEventListener('pointercancel', release);

pet.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  window.pet.openMenu();
});

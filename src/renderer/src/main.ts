import type { PetApi } from '../../preload';
import type { PetId, PetState } from '../../shared/pets';
import cursling from './pets/cursling.svg?raw';
import mossnap from './pets/mossnap.svg?raw';
import wattle from './pets/wattle.svg?raw';

declare global {
  interface Window {
    pet: PetApi;
  }
}

const ART: Record<PetId, string> = { wattle, mossnap, cursling };

/** Movement, in pixels, before a press counts as a drag instead of a click. */
const DRAG_THRESHOLD = 4;

const element = document.querySelector<HTMLElement>('#pet');
if (!element) throw new Error('The pet is missing from index.html');
const pet = element;

let press: { x: number; y: number; dragging: boolean } | null = null;

function show(state: PetState): void {
  if (pet.dataset.pet !== state.pet) {
    pet.dataset.pet = state.pet;
    pet.ariaLabel = `${state.pet}, your desktop pet`;
    pet.innerHTML = ART[state.pet];
  }
  pet.dataset.action = state.action;
  pet.dataset.facing = state.facing === 1 ? 'right' : 'left';
}

window.pet.onState(show);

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
  if (press && !press.dragging) window.pet.poke();
  release();
});
pet.addEventListener('pointercancel', release);

pet.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  window.pet.openMenu();
});

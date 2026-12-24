import { join } from 'node:path';
import {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  nativeImage,
  screen,
  session,
  systemPreferences,
  Tray,
} from 'electron';
import trayIcon from '../../resources/tray.png?inline';
import {
  PET_IDS,
  type Action,
  type PetId,
  type PetState,
} from '../shared/pets';
import { duration, nextAction, PERSONALITIES } from './brain';
import { clampToArea, homePosition, walkStep, type Point } from './position';
import { loadPet, savePet } from './settings';

const PET_SIZE = 200;
const STEP_MS = 33;

let pet: BrowserWindow | null = null;
let tray: Tray | null = null;
/** Cursor position relative to the window's corner while dragging. */
let grip: Point | null = null;
let actionTimer: NodeJS.Timeout | undefined;
let walkTimer: NodeJS.Timeout | undefined;
const state: PetState = { pet: 'wattle', action: 'idle', facing: 1 };

const settingsFile = () => join(app.getPath('userData'), 'pet.json');

function moveTo(window: BrowserWindow, { x, y }: Point): void {
  // setBounds rather than setPosition: with display scaling, repeated
  // setPosition calls can slowly change the window's size on Windows.
  window.setBounds({ x, y, width: PET_SIZE, height: PET_SIZE });
}

function keepOnScreen(): void {
  if (!pet) return;
  const bounds = pet.getBounds();
  const { workArea } = screen.getDisplayMatching(bounds);
  moveTo(pet, clampToArea(bounds, workArea, PET_SIZE));
}

function sendState(): void {
  pet?.webContents.send('pet:state', state);
}

function stopTimers(): void {
  clearTimeout(actionTimer);
  clearInterval(walkTimer);
}

function perform(action: Action): void {
  stopTimers();
  state.action = action;
  sendState();
  if (action === 'walk') walkTimer = setInterval(takeStep, STEP_MS);
  const lasts = duration(action, Math.random);
  if (Number.isFinite(lasts)) {
    actionTimer = setTimeout(() => {
      const canWalk =
        !systemPreferences.getAnimationSettings().prefersReducedMotion;
      if (action === 'idle' && Math.random() < 0.5) {
        state.facing = state.facing === 1 ? -1 : 1;
      }
      perform(nextAction(state.pet, action, Math.random, canWalk));
    }, lasts);
  }
}

function takeStep(): void {
  if (!pet) return;
  const bounds = pet.getBounds();
  const { workArea } = screen.getDisplayMatching(bounds);
  const { speed } = PERSONALITIES[state.pet];
  const step = walkStep(bounds, state.facing, speed, workArea, PET_SIZE);
  moveTo(pet, step);
  if (step.facing !== state.facing) {
    state.facing = step.facing;
    sendState();
  }
}

function choosePet(id: PetId): void {
  state.pet = id;
  savePet(settingsFile(), id);
  tray?.setContextMenu(buildMenu());
  perform('hop');
}

function togglePet(): void {
  if (!pet) return;
  if (pet.isVisible()) {
    pet.hide();
    stopTimers();
  } else {
    pet.showInactive();
    perform('hop');
  }
}

function buildMenu(): Menu {
  const act = (label: string, action: Action) => ({
    label,
    click: () => perform(action),
  });
  return Menu.buildFromTemplate([
    ...PET_IDS.map((id) => ({
      label: PERSONALITIES[id].name,
      type: 'radio' as const,
      checked: id === state.pet,
      click: () => choosePet(id),
    })),
    { type: 'separator' },
    act('Take a walk', 'walk'),
    act('Take a nap', 'sleep'),
    act(PERSONALITIES[state.pet].trick, 'trick'),
    { type: 'separator' },
    { label: 'Show or hide', click: togglePet },
    { label: 'Quit', click: () => app.quit() },
  ]);
}

function createPet(): BrowserWindow {
  const window = new BrowserWindow({
    ...homePosition(screen.getPrimaryDisplay().workArea, PET_SIZE),
    width: PET_SIZE,
    height: PET_SIZE,
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    hasShadow: false,
    skipTaskbar: true,
    // Never take keyboard focus away from the editor.
    focusable: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  });
  window.setAlwaysOnTop(true, 'floating');
  window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  window.once('ready-to-show', () => window.showInactive());
  window.webContents.on('did-finish-load', () => perform('idle'));
  window.on('closed', () => {
    stopTimers();
    pet = null;
  });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event) => event.preventDefault());

  const devUrl = process.env.ELECTRON_RENDERER_URL;
  if (!app.isPackaged && devUrl) void window.loadURL(devUrl);
  else void window.loadFile(join(__dirname, '../renderer/index.html'));
  return window;
}

function registerIpc(): void {
  ipcMain.on('pet:poke', () => perform('hop'));
  ipcMain.on('pet:drag-start', () => {
    if (!pet) return;
    const cursor = screen.getCursorScreenPoint();
    const { x, y } = pet.getBounds();
    grip = { x: cursor.x - x, y: cursor.y - y };
    perform('held');
  });
  ipcMain.on('pet:drag-move', () => {
    if (!pet || !grip) return;
    const cursor = screen.getCursorScreenPoint();
    const { workArea } = screen.getDisplayNearestPoint(cursor);
    const target = { x: cursor.x - grip.x, y: cursor.y - grip.y };
    moveTo(pet, clampToArea(target, workArea, PET_SIZE));
  });
  ipcMain.on('pet:drag-end', () => {
    grip = null;
    perform('hop');
  });
  ipcMain.on('pet:menu', () => {
    if (pet) buildMenu().popup({ window: pet });
  });
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (pet && !pet.isVisible()) togglePet();
  });
  app.on('window-all-closed', () => app.quit());
  void app.whenReady().then(() => {
    app.dock?.hide();
    // Otherwise Chromium downloads a dictionary from Google on first run.
    session.defaultSession.setSpellCheckerEnabled(false);
    state.pet = loadPet(settingsFile());
    registerIpc();
    pet = createPet();
    tray = new Tray(nativeImage.createFromDataURL(trayIcon));
    tray.setToolTip('Desktop pet');
    tray.setContextMenu(buildMenu());
    screen.on('display-removed', keepOnScreen);
    screen.on('display-metrics-changed', keepOnScreen);
  });
}

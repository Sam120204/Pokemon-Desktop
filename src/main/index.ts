import { join } from 'node:path';
import {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  nativeImage,
  screen,
  Tray,
} from 'electron';
import trayIcon from '../../resources/tray.png?inline';
import { clampToArea, homePosition, type Point } from './position';

const PET_SIZE = 160;

let pet: BrowserWindow | null = null;
let tray: Tray | null = null;
/** Cursor position relative to the window's corner while dragging. */
let grip: Point | null = null;

function moveTo(window: BrowserWindow, point: Point): void {
  // setBounds rather than setPosition: with display scaling, repeated
  // setPosition calls can slowly change the window's size on Windows.
  window.setBounds({ ...point, width: PET_SIZE, height: PET_SIZE });
}

function keepOnScreen(): void {
  if (!pet) return;
  const bounds = pet.getBounds();
  const { workArea } = screen.getDisplayMatching(bounds);
  moveTo(pet, clampToArea(bounds, workArea, PET_SIZE));
}

function togglePet(): void {
  if (!pet) return;
  if (pet.isVisible()) pet.hide();
  else pet.showInactive();
}

function buildMenu(): Menu {
  return Menu.buildFromTemplate([
    { label: 'Show or hide', click: togglePet },
    { type: 'separator' },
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
      // Otherwise Chromium downloads a dictionary from Google at startup.
      spellcheck: false,
    },
  });
  window.setAlwaysOnTop(true, 'floating');
  window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  window.once('ready-to-show', () => window.showInactive());
  window.on('closed', () => {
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
  ipcMain.on('pet:drag-start', () => {
    if (!pet) return;
    const cursor = screen.getCursorScreenPoint();
    const { x, y } = pet.getBounds();
    grip = { x: cursor.x - x, y: cursor.y - y };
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
  });
  ipcMain.on('pet:menu', () => {
    if (pet) buildMenu().popup({ window: pet });
  });
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => pet?.showInactive());
  app.on('window-all-closed', () => app.quit());
  void app.whenReady().then(() => {
    app.dock?.hide();
    registerIpc();
    pet = createPet();
    tray = new Tray(nativeImage.createFromDataURL(trayIcon));
    tray.setToolTip('Desktop pet');
    tray.setContextMenu(buildMenu());
    screen.on('display-removed', keepOnScreen);
    screen.on('display-metrics-changed', keepOnScreen);
  });
}

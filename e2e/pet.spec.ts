import {
  _electron as electron,
  expect,
  test,
  type ElectronApplication,
  type Page,
} from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

let app: ElectronApplication;
let page: Page;
let errors: string[];

test.beforeEach(async () => {
  errors = [];
  // Linux CI runners and containers can't use Chromium's own sandbox.
  const flags = process.platform === 'linux' ? ['--no-sandbox'] : [];
  // A fresh profile, so a pet saved by a developer can't change the result.
  const profile = mkdtempSync(join(tmpdir(), 'pet-e2e-'));
  app = await electron.launch({
    args: [...flags, `--user-data-dir=${profile}`, '.'],
  });
  page = await app.firstWindow();
  page.on('pageerror', (error) => errors.push(error.message));
  await expect(page.locator('#pet svg')).toBeVisible();
});

test.afterEach(async () => {
  await app.close();
});

test('the pet shows up, stays on top and never takes focus', async () => {
  await expect
    .poll(() =>
      app.evaluate(({ BrowserWindow }) => {
        const window = BrowserWindow.getAllWindows()[0];
        return {
          visible: window?.isVisible(),
          onTop: window?.isAlwaysOnTop(),
          focusable: window?.isFocusable(),
        };
      }),
    )
    .toEqual({ visible: true, onTop: true, focusable: false });
  expect(errors).toEqual([]);
});

test('clicking the pet makes it hop', async () => {
  await page.locator('#pet').click();
  await expect(page.locator('#pet')).toHaveAttribute('data-action', 'hop');
  await expect(page.locator('#pet')).toHaveAttribute('data-action', 'idle');
  expect(errors).toEqual([]);
});

test('the page cannot reach Node', async () => {
  expect(await page.evaluate(() => typeof Reflect.get(window, 'require'))).toBe(
    'undefined',
  );
});

test('dragging moves the pet and cannot push it off screen', async () => {
  const setCursor = (x: number, y: number) =>
    app.evaluate(
      ({ screen }, point) => {
        screen.getCursorScreenPoint = () => point;
      },
      { x, y },
    );
  const place = () =>
    app.evaluate(({ BrowserWindow, screen }) => {
      const bounds = BrowserWindow.getAllWindows()[0]?.getBounds();
      if (!bounds) throw new Error('no pet window');
      return { bounds, area: screen.getPrimaryDisplay().workArea };
    });

  const start = (await place()).bounds;
  await setCursor(start.x + 100, start.y + 100);
  await page.mouse.move(100, 100);
  await page.mouse.down();
  await page.mouse.move(110, 110);
  await setCursor(start.x, start.y + 70);
  await page.mouse.move(90, 90);
  await expect
    .poll(async () => (await place()).bounds)
    .toEqual({ ...start, x: start.x - 100, y: start.y - 30 });

  await setCursor(-5000, -5000);
  await page.mouse.move(80, 80);
  const { area } = await place();
  await expect
    .poll(async () => (await place()).bounds)
    .toEqual({ ...start, x: area.x, y: area.y });
  await expect(page.locator('#pet')).toHaveAttribute('data-action', 'held');
  await page.mouse.up();
  await expect(page.locator('#pet')).toHaveAttribute('data-action', 'hop');
  expect(errors).toEqual([]);
});

test('the menu switches pets and starts their actions', async () => {
  // Opens the real right-click menu, then picks an item from it.
  const pick = async (label: string) => {
    await app.evaluate(({ Menu }) => {
      Menu.prototype.popup = function () {
        Reflect.set(globalThis, 'petMenu', this);
      };
    });
    await page.locator('#pet').click({ button: 'right' });
    await expect
      .poll(() => app.evaluate(() => Reflect.has(globalThis, 'petMenu')))
      .toBe(true);
    await app.evaluate((_electron, wanted) => {
      const menu: Electron.Menu = Reflect.get(globalThis, 'petMenu');
      Reflect.deleteProperty(globalThis, 'petMenu');
      const item = menu.items.find(({ label }) => label === wanted);
      if (!item) throw new Error(`no menu item called ${wanted}`);
      item.click();
    }, label);
  };
  const pet = page.locator('#pet');
  const left = () =>
    app.evaluate(
      ({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.getBounds().x,
    );

  await pick('Mossnap');
  await expect(pet).toHaveAttribute('data-pet', 'mossnap');
  await pick('Take a nap');
  await expect(pet).toHaveAttribute('data-action', 'sleep');
  await pick('Snack');
  await expect(pet).toHaveAttribute('data-action', 'trick');

  await pick('Wattle');
  const before = await left();
  await pick('Take a walk');
  await expect(pet).toHaveAttribute('data-action', 'walk');
  await expect.poll(left).not.toBe(before);
  expect(errors).toEqual([]);
});

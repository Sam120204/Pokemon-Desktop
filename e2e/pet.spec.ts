import {
  _electron as electron,
  expect,
  test,
  type ElectronApplication,
  type Page,
} from '@playwright/test';

let app: ElectronApplication;
let page: Page;
let errors: string[];

test.beforeEach(async () => {
  errors = [];
  // Linux CI runners and containers can't use Chromium's own sandbox.
  const flags = process.platform === 'linux' ? ['--no-sandbox'] : [];
  app = await electron.launch({ args: [...flags, '.'] });
  page = await app.firstWindow();
  page.on('pageerror', (error) => errors.push(error.message));
  await expect(page.locator('#pet')).toBeVisible();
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
  await expect(page.locator('#pet')).toHaveClass(/hopping/);
  await expect(page.locator('#pet')).not.toHaveClass(/hopping/);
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
  await setCursor(start.x + 80, start.y + 80);
  await page.mouse.move(80, 80);
  await page.mouse.down();
  await page.mouse.move(90, 90);
  await setCursor(start.x - 20, start.y + 50);
  await page.mouse.move(70, 70);
  await expect
    .poll(async () => (await place()).bounds)
    .toEqual({ ...start, x: start.x - 100, y: start.y - 30 });

  await setCursor(-5000, -5000);
  await page.mouse.move(60, 60);
  const { area } = await place();
  await expect
    .poll(async () => (await place()).bounds)
    .toEqual({ ...start, x: area.x, y: area.y });
  await page.mouse.up();
  expect(errors).toEqual([]);
});

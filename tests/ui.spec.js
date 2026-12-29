const { test, expect } = require('@playwright/test');

const BASE = 'http://localhost:8080';

test.describe('Header sticky positioning', () => {
  test('header is sticky on mobile (375px)', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(BASE);
    await page.waitForLoadState('networkidle');

    const header = page.locator('header');
    const position = await header.evaluate((el) =>
      getComputedStyle(el).position
    );
    expect(position).toBe('sticky');

    const top = await header.evaluate((el) => getComputedStyle(el).top);
    expect(top).toBe('0px');
  });

  test('header is sticky on desktop (1280px)', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(BASE);
    await page.waitForLoadState('networkidle');

    const header = page.locator('header');
    const position = await header.evaluate((el) =>
      getComputedStyle(el).position
    );
    expect(position).toBe('sticky');

    const top = await header.evaluate((el) => getComputedStyle(el).top);
    expect(top).toBe('0px');
  });

  test('header stays visible when scrolling on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(BASE);
    await page.waitForLoadState('networkidle');

    // Scroll down
    await page.evaluate(() => window.scrollBy(0, 500));
    await page.waitForTimeout(200);

    const header = page.locator('header');
    const box = await header.boundingBox();
    // Header should still be at top of viewport (sticky)
    expect(box.y).toBe(0);
  });
});

test.describe('Accordion animations', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(BASE);
    await page.waitForLoadState('networkidle');
  });

  test('Colors accordion starts open with correct max-height', async ({
    page,
  }) => {
    const colorsDetails = page.locator('details').filter({ hasText: 'Colors' });
    const accBody = colorsDetails.locator('.acc-body');

    await expect(colorsDetails).toHaveAttribute('open', '');
    await expect(colorsDetails).toHaveClass(/acc-open/);

    const maxHeight = await accBody.evaluate(
      (el) => el.style.maxHeight
    );
    // Should have a non-zero maxHeight set
    expect(maxHeight).not.toBe('0');
    expect(maxHeight).not.toBe('');
  });

  test('Colors accordion collapses when clicked', async ({ page }) => {
    const colorsSummary = page
      .locator('details')
      .filter({ hasText: 'Colors' })
      .locator('summary');
    const colorsBody = page
      .locator('details')
      .filter({ hasText: 'Colors' })
      .locator('.acc-body');

    // Click to collapse
    await colorsSummary.click();
    // Wait for collapse animation
    await page.waitForTimeout(400);

    const maxHeight = await colorsBody.evaluate(
      (el) => el.style.maxHeight
    );
    expect(maxHeight).toBe('0');
  });

  test('accordion expands and collapses without visual snap', async ({
    page,
  }) => {
    const templateDetails = page
      .locator('details')
      .filter({ hasText: 'Templates' });
    const templateSummary = templateDetails.locator('summary');
    const templateBody = templateDetails.locator('.acc-body');

    // Templates starts closed
    const initMaxHeight = await templateBody.evaluate(
      (el) => el.style.maxHeight
    );
    expect(initMaxHeight === '' || initMaxHeight === '0').toBeTruthy();

    // Open it
    await templateSummary.click();
    await page.waitForTimeout(400);

    const openMaxHeight = await templateBody.evaluate(
      (el) => el.style.maxHeight
    );
    const openHeight = parseInt(openMaxHeight);
    expect(openHeight).toBeGreaterThan(0);

    // Collapse it
    await templateSummary.click();
    await page.waitForTimeout(400);

    const closedMaxHeight = await templateBody.evaluate(
      (el) => el.style.maxHeight
    );
    expect(closedMaxHeight).toBe('0');
  });

  test('rapid click does not desync state', async ({ page }) => {
    const templateDetails = page
      .locator('details')
      .filter({ hasText: 'Templates' });
    const templateSummary = templateDetails.locator('summary');

    // Open
    await templateSummary.click();
    await page.waitForTimeout(100);

    // Rapidly close then open
    await templateSummary.click();
    await page.waitForTimeout(50);
    await templateSummary.click();
    await page.waitForTimeout(400);

    // Should end up open
    await expect(templateDetails).toHaveClass(/acc-open/);
    const maxHeight = await templateDetails
      .locator('.acc-body')
      .evaluate((el) => el.style.maxHeight);
    expect(parseInt(maxHeight)).toBeGreaterThan(0);
  });
});

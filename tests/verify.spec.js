const { test, expect } = require('@playwright/test');

test('sticky header + grid accordion (desktop)', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.waitForTimeout(400);

  const headerPos = await page.evaluate(() => getComputedStyle(document.querySelector('header')).position);
  expect(headerPos).toBe('sticky');

  await page.evaluate(() => window.scrollBy(0, 400));
  await page.waitForTimeout(300);
  const yAfter = await page.evaluate(() => document.querySelector('header').getBoundingClientRect().y);
  expect(yAfter).toBe(0);

  // Colors accordion open by default
  const colors = page.locator('details').filter({ hasText: 'Colors' });
  await expect(colors).toHaveClass(/acc-open/);
  const wrapH = await colors.locator('.acc-body-wrap').evaluate(el => Math.round(el.getBoundingClientRect().height));
  expect(wrapH).toBeGreaterThan(50);

  // Collapse
  await colors.locator('summary').click();
  await page.waitForTimeout(400);
  await expect(colors).not.toHaveClass(/acc-open/);
  const wrapH2 = await colors.locator('.acc-body-wrap').evaluate(el => Math.round(el.getBoundingClientRect().height));
  expect(wrapH2).toBeLessThan(5);
});

test('sticky header + grid accordion (mobile, after tab switch)', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  await page.waitForTimeout(400);

  // Switch to Design tab
  const tabs = page.locator('.mobile-tab-btn');
  await tabs.nth(2).click();
  await page.waitForTimeout(400);

  const headerPos = await page.evaluate(() => getComputedStyle(document.querySelector('header')).position);
  expect(headerPos).toBe('sticky');

  const colors = page.locator('details').filter({ hasText: 'Colors' });
  await expect(colors).toHaveClass(/acc-open/);
  const wrapH = await colors.locator('.acc-body-wrap').evaluate(el => Math.round(el.getBoundingClientRect().height));
  expect(wrapH).toBeGreaterThan(50);

  await colors.locator('summary').click();
  await page.waitForTimeout(400);
  await expect(colors).not.toHaveClass(/acc-open/);
  const wrapH2 = await colors.locator('.acc-body-wrap').evaluate(el => Math.round(el.getBoundingClientRect().height));
  expect(wrapH2).toBeLessThan(5);
});

/**
 * Smoke: the built game loads in a real browser, the Rust/WASM core is
 * instantiated, and game code that goes through the ported modules works.
 */
import { test, expect } from '@playwright/test';

test('game boots with the Rust/WASM core', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');

    // Booted: MainGame exists and the menu screen is shown, no boot error overlay
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });
    await expect(page.locator('#screen-menu')).toBeVisible();
    await expect(page.getByText('CRITICAL BOOT ERROR')).toHaveCount(0);

    // The WASM module itself loaded
    const version = await page.evaluate(() => window.__DS_CORE__.coreVersion());
    expect(version).toMatch(/^\d+\.\d+\.\d+$/);

    // dataFormat (Rust) through the real game: TaskSystem generators
    const result = await page.evaluate(() => {
        const ts = window.game.taskSystem;
        const cat = ts.generateCategoryBreakdownData();
        const demo = ts.generateDemographicsData();
        return {
            catShares: cat.datasets.Percentage,
            catIsArray: Array.isArray(cat.datasets.Percentage),
            demoShares: demo.datasets.Percentage,
            split: window.__DS_CORE__.proportionalSplit(new Float64Array([1, 1, 1]), 100).join(','),
            currency: [window.__DS_CORE__.isCurrencyColumn('sales ($)'), window.__DS_CORE__.isCurrencyColumn('units')]
        };
    });
    expect(result.catIsArray).toBe(true);
    expect(result.catShares).toHaveLength(5);
    expect(result.catShares.reduce((a, b) => a + b, 0)).toBe(100);
    for (const s of result.catShares) {
        expect(s).toBeGreaterThanOrEqual(10);
        expect(s).toBeLessThanOrEqual(40);
    }
    expect(result.demoShares.reduce((a, b) => a + b, 0)).toBe(100);
    expect(result.split).toBe('34,33,33');
    expect(result.currency).toEqual([true, false]);

    // Currency columns in the task data table are formatted (isCurrencyColumn)
    await page.evaluate(() => {
        const ts = window.game.taskSystem;
        ts.updateDataTable(ts.generateCategoryBreakdownData());
    });
    const currencyCells = page.locator('#data-table tbody td.currency-cell');
    await expect(currencyCells).toHaveCount(5);
    expect(await currencyCells.first().textContent()).toMatch(/^\$\d/);
    await expect(page.locator('#data-table tbody td.percentage-cell')).toHaveCount(5);

    expect(pageErrors.filter(m => /wasm|ds_core|RuntimeError/i.test(m))).toEqual([]);
});

/**
 * Playtest round 9: the screens round 6 did not cover (chart studio, jail, relationships, review,
 * menu) must also fit a 360, 768 or 1280px window with no sideways scroll and their header
 * buttons inside the screen. Also checks the Rust/WASM route-slot export the map travel uses.
 */
import { test, expect } from '@playwright/test';

const SCREENS = ['screen-chart-studio', 'screen-jail', 'screen-relationships', 'screen-review', 'screen-menu'];

for (const width of [360, 768, 1280]) {
    test(`no horizontal scroll on the remaining screens at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 740 });
        await page.goto('/');
        await page.locator('#btn-new-game').click();
        await page.waitForTimeout(1500);
        await page.evaluate(() => document.getElementById('btn-skip-video')?.click());
        await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });
        await page.evaluate(() => {
            document.getElementById('diagnostic-panel')?.remove();
            document.getElementById('js-status-indicator')?.remove();
        });

        const failures = [];
        for (const screen of SCREENS) {
            await page.evaluate((s) => window.game.screenManager.showScreen(s), screen);
            await page.waitForTimeout(150);
            const m = await page.evaluate(() => {
                const right = [...document.querySelectorAll('#top-bar .top-bar-right > button')]
                    .map(b => Math.round(b.getBoundingClientRect().right));
                return { docW: document.documentElement.scrollWidth, innerW: window.innerWidth, maxRight: Math.max(...right) };
            });
            if (m.docW > m.innerW) failures.push(`${screen}: scrollWidth ${m.docW} > ${m.innerW}`);
            if (m.maxRight > m.innerW) failures.push(`${screen}: header button right edge ${m.maxRight} > ${m.innerW}`);
        }
        expect(failures).toEqual([]);
    });
}

test('the wasm route-slot export is loaded in the page and charges per six tiles', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => globalThis.__DS_CORE__, null, { timeout: 30_000 });
    const slots = await page.evaluate(() => [
        globalThis.__DS_CORE__.mapSlotsForRoute(2, 6),
        globalThis.__DS_CORE__.mapSlotsForRoute(2, 7),
        globalThis.__DS_CORE__.mapSlotsForRoute(1, 7),
    ]);
    expect(slots).toEqual([1, 2, 0]);
});

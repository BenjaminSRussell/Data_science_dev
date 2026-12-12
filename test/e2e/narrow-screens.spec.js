/**
 * Regression (playtest, viewport edges): at a 360px phone width the header's right-hand buttons
 * (INBOX, MAP, BANK, OPTS, SFX, theme, MUSIC) ran about 20px past the screen, so every screen
 * could be scrolled sideways. The header's button group now wraps on phone widths.
 *
 * Every main screen must fit the viewport at 360, 768 and 1280px: the document must not be wider
 * than the window, and the header's buttons must sit inside it.
 */
import { test, expect } from '@playwright/test';

const SCREENS = [
    'screen-game', 'screen-map', 'screen-bank', 'screen-stock-market', 'screen-library',
    'screen-career', 'screen-office', 'screen-shop', 'screen-stats', 'screen-clients',
    'screen-datasets', 'screen-staff', 'screen-newspaper',
];

for (const width of [360, 768, 1280]) {
    test(`no horizontal scroll on any main screen at ${width}px`, async ({ page }) => {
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

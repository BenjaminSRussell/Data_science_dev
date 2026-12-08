/**
 * Full-game health check: start a new game, skip the intro, and visit the
 * main screens, then confirm no uncaught page errors were raised.
 * Runs against the built game (see playwright.config.js webServer).
 */
import { test, expect } from '@playwright/test';

test('new game starts and the main screens open without page errors', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto('/');
    await expect(page.locator('#btn-new-game')).toBeVisible({ timeout: 30_000 });
    await page.locator('#btn-new-game').click();

    // Intro video may appear; skip it when it does
    const skip = page.locator('#btn-skip-video');
    if (await skip.isVisible({ timeout: 3_000 }).catch(() => false)) {
        await skip.click();
    }

    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    // index.html shows debug overlays (#diagnostic-panel covers the top-right
    // nav in CI). Remove them so the flows below click the real controls.
    await page.evaluate(() => {
        document.getElementById('diagnostic-panel')?.remove();
        document.getElementById('js-status-indicator')?.remove();
    });

    const screens = [
        ['#btn-nav-bank', '#screen-bank'],
        ['#btn-nav-map', null],
        ['#btn-nav-office', null]
    ];
    for (const [navSelector] of screens) {
        const nav = page.locator(navSelector);
        if (await nav.isVisible({ timeout: 2_000 }).catch(() => false)) {
            await nav.click();
            await page.waitForTimeout(300);
        }
    }

    // Back to the bank: its screen should be visible when the nav button is there
    if (await page.locator('#btn-nav-bank').isVisible().catch(() => false)) {
        await page.locator('#btn-nav-bank').click();
        await expect(page.locator('#screen-bank')).toBeVisible({ timeout: 5_000 });
    }

    expect(pageErrors, pageErrors.join('\n')).toEqual([]);
});

/**
 * Regression (playtest round 7, tablet touch emulation at 768px): the header's seven grey
 * buttons (INBOX, MAP, BANK, OPTS, SFX, theme, MUSIC) were 21px tall, well under the 44px
 * touch target. On a coarse pointer each must be at least 44px in both directions.
 */
import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 768, height: 1024 }, hasTouch: true });

test('header buttons are 44px touch targets on a 768px tablet', async ({ page }) => {
    await page.goto('/');
    await page.locator('#btn-new-game').tap();
    await page.waitForTimeout(1500);
    await page.evaluate(() => document.getElementById('btn-skip-video')?.click());
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });
    await page.evaluate(() => window.scrollTo(0, 0));

    const sizes = await page.evaluate(() => ['btn-research-inbox', 'btn-nav-map', 'btn-nav-bank', 'btn-settings', 'btn-sound', 'btn-theme-toggle', 'btn-music-radio']
        .map(id => { const r = document.getElementById(id).getBoundingClientRect(); return [id, Math.round(r.width), Math.round(r.height)]; }));
    for (const [id, w, h] of sizes) {
        expect(h, `${id} height`).toBeGreaterThanOrEqual(44);
        expect(w, `${id} width`).toBeGreaterThanOrEqual(44);
    }
});

test('main-screen grey and primary buttons are 44px tall on touch tablets', async ({ page }) => {
    await page.goto('/');
    await page.locator('#btn-new-game').tap();
    await page.waitForTimeout(1500);
    await page.evaluate(() => document.getElementById('btn-skip-video')?.click());
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });
    const short = {};
    for (const s of ['screen-game', 'screen-map', 'screen-bank', 'screen-stock-market', 'screen-library', 'screen-career', 'screen-office', 'screen-shop', 'screen-stats', 'screen-clients', 'screen-datasets', 'screen-staff', 'screen-newspaper']) {
        await page.evaluate((s) => window.game.screenManager.showScreen(s), s);
        await page.waitForTimeout(120);
        const bad = await page.evaluate(() => [...document.querySelectorAll('.screen-container .btn-grey, .screen-container .btn')]
            .filter(b => b.offsetParent !== null && b.getBoundingClientRect().height > 0)
            .filter(b => b.getBoundingClientRect().height < 44)
            .map(b => b.id || b.textContent.trim().slice(0, 20)));
        if (bad.length) short[s] = bad;
    }
    expect(short).toEqual({});
});

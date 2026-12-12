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

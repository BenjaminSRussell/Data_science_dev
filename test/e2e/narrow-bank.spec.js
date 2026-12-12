/**
 * Regression (playtest, input/viewport edges): the bank screen forced two fixed columns, so on a
 * 360px phone the savings and loan cards ran about 260px off the right edge and the page scrolled
 * sideways. The grid now stacks to one column when the cards would not fit.
 */
import { test, expect } from '@playwright/test';

test('bank cards stay on screen at a 360px phone width', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/');
    await page.locator('#btn-new-game').click();
    await page.waitForTimeout(1500);
    await page.evaluate(() => document.getElementById('btn-skip-video')?.click());
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });
    await page.evaluate(() => {
        document.getElementById('diagnostic-panel')?.remove();
        document.getElementById('js-status-indicator')?.remove();
        window.game.screenManager.showScreen('screen-bank');
        window.game.uiUpdater.updateBankScreen();
    });

    const cards = await page.evaluate(() => [...document.querySelectorAll('#screen-bank .bank-card')].map(c => {
        const r = c.getBoundingClientRect();
        return { left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top) };
    }));
    expect(cards.length).toBeGreaterThan(1);
    for (const c of cards) {
        expect(c.left).toBeGreaterThanOrEqual(0);
        expect(c.right).toBeLessThanOrEqual(360);
    }
    // One column on a phone: every card starts at the same x, lower than the one above it
    const lefts = new Set(cards.map(c => c.left));
    expect(lefts.size).toBe(1);
});

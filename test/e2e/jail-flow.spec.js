/**
 * Playtest round 13: the jail screen's two actions, at 360, 768 and 1280px.
 * Serve Time counts the sentence down one day per press and returns to the game screen when
 * the sentence ends. Bribe Guard refuses with too little money and takes nothing.
 */
import { test, expect } from '@playwright/test';

// Put the player in jail on the jail screen. Startup can still be switching screens, so retry
// until the jail screen is actually visible.
async function showJail(page, sentence, money, countdown) {
    await expect(async () => {
        await page.evaluate(({ sentence, money, countdown }) => {
            window.game.gameState.money = money;
            window.game.gameState.jailSentence = sentence;
            window.game.screenManager.showScreen('screen-jail');
            // The arrest path writes the countdown after it shows the screen; do the same.
            document.getElementById('jail-time-left').textContent = countdown;
        }, { sentence, money, countdown });
        await expect(page.locator('#screen-jail')).toBeVisible({ timeout: 500 });
    }).toPass({ timeout: 10_000 });
}

for (const width of [360, 768, 1280]) {
    test(`jail: serve time counts down and bribe refuses without money at ${width}px`, async ({ page }) => {
        const pageErrors = [];
        page.on('pageerror', e => pageErrors.push(e.message));
        await page.setViewportSize({ width, height: 740 });
        await page.goto('/');
        await page.locator('#btn-new-game').click();
        const skip = page.locator('#btn-skip-video');
        if (await skip.isVisible({ timeout: 5_000 }).catch(() => false)) {
            await skip.click();
        }
        await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });
        await page.locator('#intro-screen').waitFor({ state: 'hidden', timeout: 30_000 }).catch(() => {});
        await page.evaluate(() => {
            for (const id of ['diagnostic-panel', 'js-status-indicator', 'early-js-test', 'import-status']) {
                document.getElementById(id)?.remove();
            }
        });
        // Startup switches screens a moment after the intro clears; let it settle before entering jail.
        await page.waitForTimeout(1500);
        await showJail(page, 2, 1000, '2 days');
        await expect(page.locator('#jail-time-left')).toHaveText('2 days');
        await page.locator('#btn-serve-time').click();
        await expect(page.locator('#jail-time-left')).toHaveText('1 day');
        await expect(page.locator('#screen-jail')).toBeVisible();
        await page.locator('#btn-serve-time').click();
        await expect(page.locator('#screen-game')).toBeVisible({ timeout: 5_000 });
        const left = await page.evaluate(() => window.game.gameState.jailSentence);
        expect(left).toBe(0);

        // Bribe with too little money: refused, nothing taken, sentence untouched.
        await showJail(page, 3, 100, '3 days');
        await page.locator('#btn-bribe-guard').click();
        const after = await page.evaluate(() => ({ money: window.game.gameState.money, sentence: window.game.gameState.jailSentence }));
        expect(after).toEqual({ money: 100, sentence: 3 });
        expect(pageErrors, pageErrors.join('\n')).toEqual([]);
    });
}

/**
 * Regression (playtest round 7, tablet touch): main.css had a rule with no closing brace
 * (`.university-courses .location-actions-label {`), so the browser read the rest of the file
 * as part of that rule and dropped it. Everything after it was ignored, including the Settings
 * visual options: "reduce animations" (html.gp-no-animations) and "hide details"
 * (html.gp-no-details). This test turns reduce animations on and checks that an element with
 * its own transition now stops transitioning.
 */
import { test, expect } from '@playwright/test';

test('the reduce-animations visual setting actually shortens transitions', async ({ page }) => {
    await page.goto('/');
    await page.locator('#btn-new-game').click();
    await page.waitForTimeout(1500);
    await page.evaluate(() => document.getElementById('btn-skip-video')?.click());
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    // A probe element with its own one-second transition (inline style, so no stylesheet can
    // change it by accident).
    await page.evaluate(() => {
        const probe = document.createElement('div');
        probe.id = 'gp-probe';
        probe.style.transition = 'opacity 1s';
        document.body.appendChild(probe);
    });
    const dur = () => page.evaluate(() => parseFloat(getComputedStyle(document.getElementById('gp-probe')).transitionDuration));
    expect(await dur()).toBeCloseTo(1, 3);

    await page.evaluate(() => window.game.gameState.gameplaySettings.setSetting('visuals', 'animations', false));
    const after = { cls: await page.evaluate(() => document.documentElement.classList.contains('gp-no-animations')), dur: await dur() };
    expect(after.cls).toBe(true);
    expect(after.dur).toBeLessThan(0.01);
});

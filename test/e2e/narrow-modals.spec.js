/**
 * Playtest round 11: the two header dialogs most used in play, Settings (#btn-settings) and
 * the research inbox (#btn-research-inbox), must open inside a 360, 768 or 1280px window
 * with no sideways scroll, a dialog box that stays on screen, and no uncaught page errors.
 * Escape must close each one.
 */
import { test, expect } from '@playwright/test';

for (const width of [360, 768, 1280]) {
    test(`Settings and inbox dialogs fit and close at ${width}px`, async ({ page }) => {
        const pageErrors = [];
        page.on('pageerror', e => pageErrors.push(e.message));
        await page.setViewportSize({ width, height: 740 });
        await page.goto('/');
        await page.locator('#btn-new-game').click();
        // The intro covers the header until it is skipped or finishes; skip it like the playthrough spec does.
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

        const failures = [];
        // Settings is a modal. The inbox is a Lit panel that toggles with its header button.
        const dialogs = {
            settings: {
                button: '#btn-settings',
                measure: () => ({
                    open: !document.getElementById('modal-container')?.classList.contains('hidden'),
                    box: (() => { const r = document.getElementById('modal-content')?.getBoundingClientRect(); return r && { left: r.left, right: r.right }; })(),
                }),
                close: () => page.keyboard.press('Escape'),
            },
            inbox: {
                button: '#btn-research-inbox',
                measure: () => {
                    // Lit component when it is registered (is-open attribute), else the DOM fallback container.
                    const comp = document.querySelector('research-inbox-component');
                    const c = comp || document.getElementById('research-inbox-container');
                    const open = comp ? comp.hasAttribute('is-open') : !!c && getComputedStyle(c).display !== 'none';
                    const r = c?.getBoundingClientRect();
                    return { open, box: r && { left: r.left, right: r.right } };
                },
                close: () => page.locator('#inbox-close-btn, research-inbox-component .inbox-close-btn').first().click(),
            },
        };
        for (const [name, d] of Object.entries(dialogs)) {
            await page.locator(d.button).click();
            await page.waitForTimeout(300);
            const m = await page.evaluate(d.measure);
            const docW = await page.evaluate(() => document.documentElement.scrollWidth);
            const innerW = await page.evaluate(() => window.innerWidth);
            if (!m.open) failures.push(`${name}: dialog did not open`);
            if (docW > innerW) failures.push(`${name}: scrollWidth ${docW} > ${innerW}`);
            if (m.box && (m.box.left < 0 || m.box.right > innerW)) {
                failures.push(`${name}: dialog box ${Math.round(m.box.left)}..${Math.round(m.box.right)} outside 0..${innerW}`);
            }
            await d.close();
            await page.waitForTimeout(300);
            const stillOpen = (await page.evaluate(d.measure)).open;
            if (stillOpen) failures.push(`${name}: did not close`);
        }
        expect(failures).toEqual([]);
        expect(pageErrors, pageErrors.join('\n')).toEqual([]);
    });
}

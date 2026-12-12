/**
 * Regression (playtest): the buy and sell prompts read the share count with parseInt,
 * so "1e3" bought 1 share and "2.5" bought 2 with no message. The count is now read with
 * Number, and StockMarket's whole-share check reports a fraction as an error.
 */
import { test, expect } from '@playwright/test';

test('stock buy prompt reads 1e3 as 1000 shares and refuses 2.5', async ({ page }) => {
    await page.goto('/');
    await page.locator('#btn-new-game').click();
    await page.waitForTimeout(1500);
    await page.evaluate(() => document.getElementById('btn-skip-video')?.click());
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });
    await page.evaluate(() => {
        document.getElementById('diagnostic-panel')?.remove();
        document.getElementById('js-status-indicator')?.remove();
        // Trading needs a licence; this test is about the share count, not the licence gate
        window.game.stockMarket.checkTradingLicense = () => ({ allowed: true });
        window.game.gameState.money = 1_000_000;
    });

    const stockId = await page.evaluate(() => window.game.stockMarket.stocks[0].id);

    page.once('dialog', d => d.accept('1e3'));
    await page.evaluate((id) => window.game.handleBuyStock(id), stockId);
    expect(await page.evaluate((id) => window.game.stockMarket.portfolio.getQuantity(id), stockId)).toBe(1000);

    page.once('dialog', d => d.accept('2.5'));
    await page.evaluate((id) => window.game.handleBuyStock(id), stockId);
    expect(await page.evaluate((id) => window.game.stockMarket.portfolio.getQuantity(id), stockId)).toBe(1000);
});

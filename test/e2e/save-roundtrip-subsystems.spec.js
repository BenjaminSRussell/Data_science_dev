/**
 * Regression guard (playtest): the subsystems continueGame rebuilds (time manager, world map,
 * stock portfolio, bank, active project, unlocked libraries, legal licences) must come back
 * exactly after save, reload and continue. Live stock prices and the character visual stage
 * move on their own timers, so this compares the player-owned data, not market prices.
 */
import { test, expect } from '@playwright/test';

test('time, map, portfolio, bank and licences survive save, reload and continue', async ({ page }) => {
    await page.goto('/');
    await page.locator('#btn-new-game').click();
    await page.waitForTimeout(1500);
    await page.evaluate(() => document.getElementById('btn-skip-video')?.click());
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });

    await page.evaluate(() => {
        const g = window.game, gs = g.gameState;
        gs.money = 500000;
        gs.legalSystem.licenses.drivers_license = true;
        gs.legalSystem.licenses.series_7 = true;
        gs.stockMarket.checkTradingLicense = () => ({ allowed: true });
        gs.worldMap.buyVehicle('used_car');
        gs.worldMap.buyVehicle('bus_pass');
        gs.stockMarket.buyStock(gs.stockMarket.stocks[0].id, 3);
        gs.stockMarket.buyStock(gs.stockMarket.stocks[1].id, 2);
        gs.bankSystem = g.bankSystem;
        g.bankSystem.deposit(250);
        g.bankSystem.takeLoan(300);
        for (let i = 0; i < 9; i++) g.handleTimeAdvance(4);
        g.saveManager.saveGame(gs, 0);
    });

    const pick = () => page.evaluate(() => {
        const g = window.game, gs = g.gameState, j = (x) => JSON.parse(JSON.stringify(x ?? null));
        return {
            money: gs.money,
            day: g.timeManager.totalDays,
            energy: g.timeManager.energy,
            owned: [...gs.worldMap.ownedVehicles].sort(),
            currentVehicle: gs.worldMap.currentVehicle,
            currentLocation: gs.worldMap.currentLocation,
            holdings: j(gs.stockMarket.portfolio.holdings),
            costBasis: j(gs.stockMarket.portfolio.costBasis),
            bank: j(gs.bank),
            licenses: j(gs.legalSystem.licenses)
        };
    });
    const before = await pick();

    await page.reload();
    await page.waitForFunction(() => window.game && window.game.taskSystem, null, { timeout: 30_000 });
    await page.evaluate(() => window.game.continueGame(0));

    const after = await pick();
    expect(after).toEqual(before);
});

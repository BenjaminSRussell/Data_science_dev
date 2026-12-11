/**
 * Parity: NPCManager unlock arithmetic (item 30, slice 2). The ethics gate (minimum or maximum by
 * sign) and the net worth sum now come from Rust/WASM. The live isNPCUnlocked and
 * getPlayerNetWorth must agree with the frozen formulas over positive, zero, negative and fractional
 * requirements and a seeded set of ethics and money values.
 */
import { describe, it, expect } from 'vitest';
import { NPCManager } from '../../src/js/game/NPCManager.js';
import { referenceEthicsBlocks, referenceNetWorth } from './reference/NPCUnlockMath.js';

describe('NPCManager unlock arithmetic parity', () => {
    it('isNPCUnlocked on the ethics requirement matches the frozen gate over seeded values', () => {
        const reqs = [-10, -5, -0.5, 0, 0.5, 20, 60];
        const ethicsVals = [-12, -5, -4.5, 0, 0.25, 19.5, 20, 60, 61];
        let a = 1717;
        const cases = [];
        for (const r of reqs) for (const e of ethicsVals) cases.push([r, e]);
        for (let i = 0; i < 300; i++) {
            a = (a * 1103515245 + 12345) >>> 0;
            cases.push([((a >>> 3) % 200) / 10 - 10, ((a >>> 9) % 2000) / 50 - 20]);
        }
        for (const [req, ethics] of cases) {
            const mgr = new NPCManager({ characterStats: { ethics, getStat: () => 0 }, money: 0, timeManager: { totalDays: 99 } });
            const npc = { id: 'x', unlockRequirement: { ethics: req } };
            expect(mgr.isNPCUnlocked(npc), `req ${req} ethics ${ethics}`).toBe(!referenceEthicsBlocks(ethics, req));
        }
    });

    it('getPlayerNetWorth matches the frozen sum over seeded balances', () => {
        let a = 1818;
        for (let i = 0; i < 200; i++) {
            a = (a * 1103515245 + 12345) >>> 0;
            const money = (a % 5000) - 1000;
            const savings = ((a >>> 4) % 3000);
            const portfolio = ((a >>> 8) % 2000) - 500;
            const loan = ((a >>> 12) % 1500);
            const gs = {
                money,
                bank: { savings, loan },
                stockMarket: { getPortfolioValue: () => portfolio },
            };
            const mgr = new NPCManager(gs);
            expect(mgr.getPlayerNetWorth()).toBe(referenceNetWorth(money, savings, portfolio, loan));
        }
    });
});

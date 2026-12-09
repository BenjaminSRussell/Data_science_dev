/**
 * Parity: WorldEventManager expiry rules (item 2). Expiry day and the still-running test now
 * come from Rust/WASM (worldEventExpiryDay, worldEventStillRunning). The frozen JS expressions
 * and the live triggerEvent/processDay must agree on durations (missing, zero, NaN, fractional,
 * negative) and on seeded start days.
 */
import { describe, it, expect } from 'vitest';
import { WorldEventManager } from '../../src/js/game/WorldEventManager.js';
import { referenceExpiryDay, referenceStillRunning } from './reference/WorldEventTiming.js';

const DURATIONS = [undefined, null, 0, -0, NaN, 1, 2.5, 7, 14, -3];

function stub(day) {
    return {
        gameState: { timeManager: { totalDays: day } },
        events: [],
        activeModifiers: [],
        isActive: WorldEventManager.prototype.isActive,
    };
}

describe('WorldEventManager expiry parity', () => {
    it('triggerEvent sets the same expiry day as the frozen JS for every duration', () => {
        for (const duration of DURATIONS) {
            for (const day of [0, 3, 40]) {
                const s = stub(day);
                WorldEventManager.prototype.triggerEvent.call(s, { id: `e${String(duration)}${day}`, effect: () => {}, duration });
                expect(Object.is(s.activeModifiers[0].expiry, referenceExpiryDay(day, duration)),
                    `day=${day} duration=${String(duration)}`).toBe(true);
            }
        }
    });

    it('processDay ends exactly the events the frozen JS says have expired', () => {
        let a = 99;
        for (let i = 0; i < 500; i++) {
            a = (a * 1103515245 + 12345) >>> 0;
            const today = a % 30;
            const expiries = [today - 1, today, today + 1, today + (a % 5)];
            const s = stub(today);
            s.activeModifiers = expiries.map((expiry, k) => ({ id: `m${k}`, type: `m${k}`, value: 1, expiry }));
            s.eventPool = {};
            const { ended } = WorldEventManager.prototype.processDay.call(s);
            const expected = expiries
                .map((expiry, k) => (referenceStillRunning(today, expiry) ? null : `m${k}`))
                .filter(Boolean);
            expect(ended).toEqual(expected);
        }
    });
});

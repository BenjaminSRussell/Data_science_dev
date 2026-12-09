/**
 * Parity: TimeManager.getRemainingSlots (round 12). The count now comes from Rust/WASM
 * (timeRemainingSlots). The frozen pre-port body and the live method must agree on every
 * slot from 0 to past the day's end, on fractions, negatives, NaN and numeric strings,
 * and on a seeded run of slots.
 */
import { describe, it, expect } from 'vitest';
import { TimeManager, SLOTS_PER_DAY } from '../../src/js/game/TimeManager.js';
import { referenceRemainingSlots } from './reference/TimeRemainingSlots.js';

const FIXED = [0, 1, 2, SLOTS_PER_DAY - 1, SLOTS_PER_DAY, SLOTS_PER_DAY + 2, -1, 2.5, NaN, '3', 'x', null, undefined, Infinity];

describe('TimeManager.getRemainingSlots parity', () => {
    it('matches the frozen JS on fixed edge slots', () => {
        for (const timeSlot of FIXED) {
            const live = TimeManager.prototype.getRemainingSlots.call({ timeSlot });
            const ref = referenceRemainingSlots(SLOTS_PER_DAY, timeSlot);
            expect(Object.is(live, ref), `timeSlot=${String(timeSlot)}`).toBe(true);
        }
    });

    it('matches the frozen JS across a seeded run of slots', () => {
        let a = 777;
        for (let i = 0; i < 2000; i++) {
            a = (a * 1103515245 + 12345) >>> 0;
            const timeSlot = (a % 13) - 2 + (a % 7) / 4;
            expect(TimeManager.prototype.getRemainingSlots.call({ timeSlot }))
                .toBe(referenceRemainingSlots(SLOTS_PER_DAY, timeSlot));
        }
    });
});

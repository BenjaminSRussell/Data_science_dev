/**
 * Parity: LocationDetailSystem cost helpers (item 28). The slot floor, energy floor and money
 * debit sign now come from Rust/WASM. The live slotsAtLeastOne, energyCostOf and moneyDebit must
 * match the frozen JS over edge values (absent, NaN, infinite, negative, fractional, zero,
 * numeric strings) and a seeded sweep.
 */
import { describe, it, expect } from 'vitest';
import { slotsAtLeastOne, energyCostOf, moneyDebit } from '../../src/js/game/locations/LocationDetailSystem.js';
import { referenceSlots, referenceEnergy, referenceMoneyDebit } from './reference/LocationCostRules.js';

const EDGE = [undefined, null, NaN, Infinity, -Infinity, -3, -0.5, 0, 0.5, 1, 1.9, 2, 2.5, 9.99, '4', '2.7', 'x', ''];

describe('LocationDetailSystem cost helpers parity', () => {
    it('slotsAtLeastOne matches the frozen JS over edge values', () => {
        for (const v of EDGE) for (const f of EDGE) {
            expect(slotsAtLeastOne(v, f), `${String(v)} / ${String(f)}`).toBe(referenceSlots(v, f));
        }
    });

    it('energyCostOf matches the frozen JS over edge values', () => {
        for (const v of EDGE) for (const f of EDGE) {
            expect(energyCostOf(v, f), `${String(v)} / ${String(f)}`).toBe(referenceEnergy(v, f));
        }
    });

    it('moneyDebit matches the frozen JS over feature and effect edge values', () => {
        const features = [undefined, {}, { cost: 0 }, { cost: 40 }, { cost: -5 }, { moneyCost: 0 },
            { moneyCost: 25 }, { moneyCost: -25 }, { moneyCost: NaN, cost: 10 }, { moneyCost: '12' }];
        for (const f of features) for (const e of EDGE) {
            expect(moneyDebit(f, e), `${JSON.stringify(f)} / ${String(e)}`).toBe(referenceMoneyDebit(f, e));
        }
    });

    it('a seeded sweep agrees with the frozen JS for slots, energy and money', () => {
        let a = 1414;
        for (let i = 0; i < 1000; i++) {
            a = (a * 1103515245 + 12345) >>> 0;
            const v = ((a >>> 3) % 2000) / 100 - 5;
            const f = ((a >>> 9) % 1000) / 50 - 4;
            expect(slotsAtLeastOne(v, f)).toBe(referenceSlots(v, f));
            expect(energyCostOf(v, f)).toBe(referenceEnergy(v, f));
            expect(moneyDebit({ moneyCost: v }, f)).toBe(referenceMoneyDebit({ moneyCost: v }, f));
        }
    });
});

/**
 * Table parity: src/js/data/locations.js now gets its tables from Rust
 * (crates/ds-core/src/tables/locations.rs). Each export must match the frozen
 * original literal exactly: keys, key order, values (Object.is) and frozen state.
 */
import { describe, it, expect } from 'vitest';
import * as live from '../../src/js/data/locations.js';
import * as ref from './reference/locations.js';
import { tableDiffs, countLeaves } from './tableParity.js';

// Leaf counts of the original literals (non-vacuity guard; countLeaves also counts each array length).
const LEAVES = {
    OFFICE_LOCATIONS: 118,
    TIME_OF_DAY: 49,
    WEATHER_EFFECTS: 21,
    DESK_ITEMS: 33,
    OFFICE_EVENTS: 25
};

describe('locations.js tables built in Rust', () => {
    it('exports the same names as the original', () => {
        expect(Object.keys(live).sort()).toEqual(Object.keys(ref).sort());
        expect(Object.keys(ref).sort()).toEqual(Object.keys(LEAVES).sort());
    });

    for (const [name, leaves] of Object.entries(LEAVES)) {
        it(`${name} matches the original literal`, () => {
            expect(countLeaves(ref[name])).toBe(leaves);
            expect(live[name].length).toBeGreaterThan(0);
            expect(tableDiffs(live[name], ref[name])).toEqual([]);
        });
    }

    it('only the visitable shops have the hidden key', () => {
        const withHidden = live.OFFICE_LOCATIONS.filter(l => Object.hasOwn(l, 'hidden')).map(l => l.id);
        expect(withHidden).toEqual(['coffee_shop', 'donut_shop', 'bagel_shop', 'flower_store', 'real_estate']);
    });
});

/**
 * Parity: OFFICES and STAFF_TYPES now come from Rust (crates/ds-core/src/tables/tycoon.rs).
 * The frozen reference is the original JS literal; the live tables must match it
 * key for key, in order, by Object.is, with the same frozen state. Only some staff
 * rows have a bonus, each with a different key, so the shapes differ by row.
 */
import { describe, it, expect } from 'vitest';
import { tableDiffs, countLeaves } from './tableParity.js';
import * as live from '../../src/js/data/tycoonData.js';
import * as reference from './reference/tycoonData.js';

describe('tycoonData table parity', () => {
    it('exports the same names', () => {
        expect(Object.keys(live)).toEqual(Object.keys(reference));
    });

    it('OFFICES matches the original literal', () => {
        // 6 rows x 8 keys
        expect(countLeaves(reference.OFFICES)).toBeGreaterThanOrEqual(48);
        expect(live.OFFICES.length).toBe(6);
        expect(tableDiffs(live.OFFICES, reference.OFFICES)).toEqual([]);
    });

    it('STAFF_TYPES matches the original literal', () => {
        // 7 rows x 6 scalar keys, 17 skills, 2 bonus values
        expect(countLeaves(reference.STAFF_TYPES)).toBeGreaterThanOrEqual(61);
        expect(live.STAFF_TYPES.length).toBe(7);
        expect(tableDiffs(live.STAFF_TYPES, reference.STAFF_TYPES)).toEqual([]);
    });
});

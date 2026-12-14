/**
 * Data-tier parity: ETHICS_ARC_THRESHOLD from src/js/data/ethics.js now comes from Rust
 * (crates/ds-core/src/tables). The frozen reference is the original JS literal;
 * the live export must match it key for key, value for value (Object.is), with
 * the same frozen state.
 */
import { describe, it, expect } from 'vitest';
import { tableDiffs, countLeaves } from './tableParity.js';
import * as live from '../../src/js/data/ethics.js';
import * as reference from './reference/ethics.js';

describe('ethics.js table parity', () => {
    it('ETHICS_ARC_THRESHOLD matches the original literal', () => {
        expect(tableDiffs(live.ETHICS_ARC_THRESHOLD, reference.ETHICS_ARC_THRESHOLD)).toEqual([]);
    });

    it('is not vacuous', () => {
        expect(countLeaves(reference.ETHICS_ARC_THRESHOLD)).toBeGreaterThanOrEqual(1);
        expect(countLeaves(live.ETHICS_ARC_THRESHOLD)).toBeGreaterThanOrEqual(1);
    });
});

describe('ethicsBand (still JS) agrees with the reference', () => {
    it('same band for edge values', () => {
        for (const v of [-31, -30, -29, 0, 29, 30, 31, '40', 'x', null, undefined, NaN]) {
            expect(live.ethicsBand(v)).toBe(reference.ethicsBand(v));
        }
        expect(live.ETHICS_ARC_THRESHOLD).toBe(30);
    });
});

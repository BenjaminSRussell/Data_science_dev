/**
 * Data-tier parity: RANKS from src/js/data/ranks.js now comes from Rust
 * (crates/ds-core/src/tables). The frozen reference is the original JS literal;
 * the live export must match it key for key, value for value (Object.is), with
 * the same frozen state.
 */
import { describe, it, expect } from 'vitest';
import { tableDiffs, countLeaves } from './tableParity.js';
import * as live from '../../src/js/data/ranks.js';
import * as reference from './reference/ranks.js';

describe('ranks.js table parity', () => {
    it('RANKS matches the original literal', () => {
        expect(tableDiffs(live.RANKS, reference.RANKS)).toEqual([]);
    });

    it('is not vacuous', () => {
        expect(countLeaves(reference.RANKS)).toBeGreaterThanOrEqual(47);
        expect(countLeaves(live.RANKS)).toBeGreaterThanOrEqual(47);
    });
});

describe('RANKS shape', () => {
    it('is a non-empty plain array of plain objects', () => {
        expect(Array.isArray(live.RANKS)).toBe(true);
        expect(live.RANKS.length).toBe(7);
        expect(Object.getPrototypeOf(live.RANKS[0])).toBe(Object.prototype);
    });
});

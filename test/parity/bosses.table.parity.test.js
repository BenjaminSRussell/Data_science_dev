/**
 * Parity: BOSS_MOODS and BOSSES now come from Rust (tables/bosses.rs). Each must be
 * identical to the original JS literal (frozen copy in reference/bosses.js).
 */
import { describe, it, expect } from 'vitest';
import { tableDiffs, countLeaves } from './tableParity.js';
import * as live from '../../src/js/data/bosses.js';
import * as ref from './reference/bosses.js';

describe('bosses table parity', () => {
    it('exports the same names', () => {
        expect(Object.keys(live).sort()).toEqual(Object.keys(ref).sort());
    });
    it('BOSS_MOODS matches the original', () => {
        expect(countLeaves(ref.BOSS_MOODS)).toBeGreaterThanOrEqual(6);
        expect(live.BOSS_MOODS.length).toBe(6);
        expect(tableDiffs(live.BOSS_MOODS, ref.BOSS_MOODS)).toEqual([]);
    });
    it('BOSSES matches the original', () => {
        expect(countLeaves(ref.BOSSES)).toBeGreaterThanOrEqual(118);
        expect(live.BOSSES.length).toBe(6);
        expect(tableDiffs(live.BOSSES, ref.BOSSES)).toEqual([]);
    });
});

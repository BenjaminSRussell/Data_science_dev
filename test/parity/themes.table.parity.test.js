/**
 * Parity: SCREEN_THEMES now comes from Rust (tables/themes.rs). It must be identical
 * to the original JS literal (frozen copy in reference/themes.js), key order included.
 */
import { describe, it, expect } from 'vitest';
import { tableDiffs, countLeaves } from './tableParity.js';
import * as live from '../../src/js/data/themes.js';
import * as ref from './reference/themes.js';

describe('themes table parity', () => {
    it('exports the same names', () => {
        expect(Object.keys(live).sort()).toEqual(Object.keys(ref).sort());
    });
    it('SCREEN_THEMES matches the original', () => {
        expect(countLeaves(ref.SCREEN_THEMES)).toBeGreaterThanOrEqual(72);
        expect(Object.keys(live.SCREEN_THEMES).length).toBe(18);
        expect(tableDiffs(live.SCREEN_THEMES, ref.SCREEN_THEMES)).toEqual([]);
    });
});

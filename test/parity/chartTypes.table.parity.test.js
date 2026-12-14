/**
 * Parity: CHART_TYPES now comes from Rust (tables/chart_types.rs). It must be
 * identical to the original JS literal (frozen copy in reference/chartTypes.js).
 */
import { describe, it, expect } from 'vitest';
import { tableDiffs, countLeaves } from './tableParity.js';
import * as live from '../../src/js/data/chartTypes.js';
import * as ref from './reference/chartTypes.js';

describe('chartTypes table parity', () => {
    it('exports the same names', () => {
        expect(Object.keys(live).sort()).toEqual(Object.keys(ref).sort());
    });
    it('CHART_TYPES matches the original', () => {
        expect(countLeaves(ref.CHART_TYPES)).toBeGreaterThanOrEqual(36);
        expect(live.CHART_TYPES.length).toBe(9);
        expect(tableDiffs(live.CHART_TYPES, ref.CHART_TYPES)).toEqual([]);
    });
});

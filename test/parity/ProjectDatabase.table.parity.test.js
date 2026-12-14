/**
 * Data-tier parity: PROJECT_TYPES and CONTRACTS from src/js/game/ProjectDatabase.js
 * now come from Rust (crates/ds-core/src/tables/project_database.rs). The frozen
 * reference is the original JS literal; the live exports must match it key for
 * key (same order), value for value (Object.is), with the same frozen state.
 */
import { describe, it, expect } from 'vitest';
import { tableDiffs, countLeaves } from './tableParity.js';
import * as live from '../../src/js/game/ProjectDatabase.js';
import * as reference from './reference/ProjectDatabase.js';

describe('ProjectDatabase.js table parity', () => {
    it('exports the same names', () => {
        expect(Object.keys(live).sort()).toEqual(Object.keys(reference).sort());
    });

    it('PROJECT_TYPES matches the original literal', () => {
        expect(tableDiffs(live.PROJECT_TYPES, reference.PROJECT_TYPES)).toEqual([]);
    });

    it('CONTRACTS matches the original literal', () => {
        expect(tableDiffs(live.CONTRACTS, reference.CONTRACTS)).toEqual([]);
    });

    it('is not vacuous', () => {
        expect(countLeaves(reference.PROJECT_TYPES)).toBeGreaterThanOrEqual(4);
        expect(countLeaves(reference.CONTRACTS)).toBeGreaterThanOrEqual(156);
        expect(countLeaves(live.CONTRACTS)).toBeGreaterThanOrEqual(156);
        expect(live.CONTRACTS.length).toBe(9);
        expect(Object.keys(live.PROJECT_TYPES).length).toBe(4);
    });

    it('rows are plain objects', () => {
        expect(Array.isArray(live.CONTRACTS)).toBe(true);
        expect(Object.getPrototypeOf(live.CONTRACTS[0])).toBe(Object.prototype);
        expect(Array.isArray(live.CONTRACTS[0].stages)).toBe(true);
        expect(Object.getPrototypeOf(live.CONTRACTS[0].xpReward)).toBe(Object.prototype);
    });
});

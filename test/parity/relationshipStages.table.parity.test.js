/**
 * Data-tier parity: RELATIONSHIP_STAGES from src/js/data/relationshipStages.js now comes from Rust
 * (crates/ds-core/src/tables). The frozen reference is the original JS literal;
 * the live export must match it key for key, value for value (Object.is), with
 * the same frozen state.
 */
import { describe, it, expect } from 'vitest';
import { tableDiffs, countLeaves } from './tableParity.js';
import * as live from '../../src/js/data/relationshipStages.js';
import * as reference from './reference/relationshipStages.js';

describe('relationshipStages.js table parity', () => {
    it('RELATIONSHIP_STAGES matches the original literal', () => {
        expect(tableDiffs(live.RELATIONSHIP_STAGES, reference.RELATIONSHIP_STAGES)).toEqual([]);
    });

    it('is not vacuous', () => {
        expect(countLeaves(reference.RELATIONSHIP_STAGES)).toBeGreaterThanOrEqual(21);
        expect(countLeaves(live.RELATIONSHIP_STAGES)).toBeGreaterThanOrEqual(21);
    });
});

describe('RELATIONSHIP_STAGES frozen state', () => {
    it('array and every row are frozen, non-empty', () => {
        expect(live.RELATIONSHIP_STAGES.length).toBe(5);
        expect(Object.isFrozen(live.RELATIONSHIP_STAGES)).toBe(true);
        expect(live.RELATIONSHIP_STAGES.every(Object.isFrozen)).toBe(true);
    });
});

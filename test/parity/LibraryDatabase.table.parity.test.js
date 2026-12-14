/**
 * Data-tier parity: LIBRARY_CONTENT and CATEGORIES from src/js/game/LibraryDatabase.js
 * now come from Rust (crates/ds-core/src/tables/library_database.rs). The frozen
 * reference is the original JS literal; the live exports must match it key for
 * key (same order), value for value (Object.is), with the same frozen state.
 */
import { describe, it, expect } from 'vitest';
import { tableDiffs, countLeaves } from './tableParity.js';
import * as live from '../../src/js/game/LibraryDatabase.js';
import * as reference from './reference/LibraryDatabase.js';

describe('LibraryDatabase.js table parity', () => {
    it('exports the same names', () => {
        expect(Object.keys(live).sort()).toEqual(Object.keys(reference).sort());
    });

    it('LIBRARY_CONTENT matches the original literal', () => {
        expect(tableDiffs(live.LIBRARY_CONTENT, reference.LIBRARY_CONTENT)).toEqual([]);
    });

    it('CATEGORIES matches the original literal', () => {
        expect(tableDiffs(live.CATEGORIES, reference.CATEGORIES)).toEqual([]);
    });

    it('is not vacuous', () => {
        expect(countLeaves(reference.LIBRARY_CONTENT)).toBeGreaterThanOrEqual(57);
        expect(countLeaves(live.LIBRARY_CONTENT)).toBeGreaterThanOrEqual(57);
        expect(countLeaves(reference.CATEGORIES)).toBeGreaterThanOrEqual(4);
        expect(live.LIBRARY_CONTENT.length).toBe(7);
        expect(Object.keys(live.CATEGORIES).length).toBe(4);
    });

    it('rows are plain objects', () => {
        expect(Array.isArray(live.LIBRARY_CONTENT)).toBe(true);
        expect(Object.getPrototypeOf(live.LIBRARY_CONTENT[0])).toBe(Object.prototype);
    });
});

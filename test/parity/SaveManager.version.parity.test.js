/**
 * Parity: SaveManager.migrateSaveRecord version decision (item 27). The newer-than-supported
 * check and the migration step count now come from Rust/WASM. Over legacy, current, newer,
 * negative, fractional and non-integer versions, the live migrateSaveRecord must return exactly
 * what the frozen version returns, including null.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { migrateSaveRecord, SAVE_VERSION } from '../../src/js/save/SaveManager.js';
import { referenceMigrateSaveRecord } from './reference/SaveVersionDecision.js';

const VERSIONS = [-1, 0, 0.5, 1, 2, 3, 'x', undefined, null, NaN];

function recordFor(version) {
    return { version, slotIndex: 1, timestamp: 5, metadata: { name: 'A' }, state: { money: 12 } };
}

describe('SaveManager migrateSaveRecord version parity', () => {
    beforeEach(() => vi.spyOn(console, 'warn').mockImplementation(() => {}));

    it('returns the frozen result for every version, including unusable ones', () => {
        expect(SAVE_VERSION).toBe(1);
        for (const v of VERSIONS) {
            const a = migrateSaveRecord(recordFor(v));
            const b = referenceMigrateSaveRecord(recordFor(v));
            expect(a === null, `version ${v}`).toBe(b === null);
            if (b !== null) expect(a).toEqual(b);
        }
    });

    it('a legacy unversioned record migrates to the same record as the frozen JS', () => {
        const legacy = { slotIndex: 0, timestamp: 1, money: 3, name: 'L' };
        expect(migrateSaveRecord({ ...legacy })).toEqual(referenceMigrateSaveRecord({ ...legacy }));
    });
});

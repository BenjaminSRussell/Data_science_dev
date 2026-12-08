/**
 * Parity: relationshipStage, the 0-100 relationship to stage lookup. The frozen
 * reference is the original JS; the live function picks the tier index in Rust
 * (relationshipStageIndex) and returns the same table entry. Values include
 * thresholds, just-below thresholds, negative, string, missing, NaN and
 * infinite inputs. Returned stages must be identical by value (toStrictEqual).
 */
import { describe, it, expect } from 'vitest';
import { relationshipStage as refStage } from './reference/relationshipStages.js';
import { relationshipStage as liveStage } from '../../src/js/data/relationshipStages.js';

const FIXED = [undefined, null, NaN, Infinity, -Infinity, -1, 0, 0.5, 19.99, 20, 39.99, 40, 59.99, 60, 79.99, 80, 99, 100, 101, '0', '45', '80', 'x', true];

function prng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

describe('relationshipStage parity', () => {
    it('returns the same stage as the original JS for every fixed value', () => {
        for (const v of FIXED) {
            expect(liveStage(v)).toStrictEqual(refStage(v));
        }
    });

    it('returns the same stage as the original JS across 1000 seeded values', () => {
        const r = prng(31);
        for (let i = 0; i < 1000; i++) {
            const v = r() * 140 - 20;
            expect(liveStage(v)).toStrictEqual(refStage(v));
        }
    });
});

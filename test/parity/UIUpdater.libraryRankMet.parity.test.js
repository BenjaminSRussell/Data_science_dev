/**
 * Parity: UIUpdater.libraryRankMet, the library unlock rank check (#3078).
 * Static method harness: the live and frozen classes must agree on every seeded
 * (lib, rankIndex) pair, including missing or odd values (undefined lib, NaN, strings,
 * zero and negative requirements). The comparison is in Rust (libraryRankMet); JS keeps
 * the Number/|| coercions it always had.
 */
import { describe, it, expect } from 'vitest';
import { UIUpdater as RefUI } from './reference/UIUpdater.js';
import { UIUpdater as LiveUI } from '../../src/js/ui/UIUpdater.js';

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

const ODD_REQ = [undefined, null, NaN, 0, -3, '5', 'x'];
const ODD_RANK = [undefined, null, NaN, -1, '2', 0];

describe('UIUpdater.libraryRankMet parity', () => {
    it('matches the original JS across seeded library and rank pairs', () => {
        const r = prng(2026);
        for (let i = 0; i < 400; i++) {
            const req = r() < 0.9 ? Math.floor(r() * 12) : ODD_REQ[Math.floor(r() * ODD_REQ.length)];
            const rank = r() < 0.9 ? Math.floor(r() * 12) - 1 : ODD_RANK[Math.floor(r() * ODD_RANK.length)];
            const lib = r() < 0.05 ? undefined : { reqLevel: req };
            expect(LiveUI.libraryRankMet(lib, rank)).toBe(RefUI.libraryRankMet(lib, rank));
        }
    });

    it('treats a level-one library as open from rank zero', () => {
        expect(LiveUI.libraryRankMet({ reqLevel: 1 }, 0)).toBe(true);
        expect(LiveUI.libraryRankMet({ reqLevel: 4 }, 2)).toBe(false);
        expect(LiveUI.libraryRankMet({ reqLevel: 4 }, 3)).toBe(true);
    });
});

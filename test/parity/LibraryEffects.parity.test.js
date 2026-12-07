/**
 * Parity: LibraryEffects (stage work multiplier, cleaning bug chance, training
 * XP multiplier, creativity bonus, effective creativity, requirement check).
 * The frozen reference is the original JS; the live module now delegates to
 * Rust (libraryEffects). Outputs must match for seeded game states, including
 * junk library entries, odd creativity values and both AI creativity paths.
 */
import { describe, it, expect } from 'vitest';
import * as ref from './reference/LibraryEffects.js';
import * as live from '../../src/js/game/LibraryEffects.js';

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

const IDS = Object.values(live.LIBRARY_IDS);
const JUNK = ['x', 5, null];
const STAGES = [
    null, undefined,
    { type: 'scraping', site: 'static' },
    { type: 'scraping', site: 'dynamic' },
    { type: 'scraping' },
    { type: 'cleaning' },
    { type: 'game_dev' },
    { type: 'other', creative: true },
    { type: 'other' }
];
const CREATIVITY = [undefined, NaN, 3, '4', Infinity, -2, 0];
const REQUIRES = [undefined, null, '', 'lib_soup', ['lib_soup', 'lib_pandas'], [], 'x', 5, ['lib_regex', 'x']];

describe('LibraryEffects parity (original JS vs Rust libraryEffects)', () => {
    it('matches the original for 2000 seeded game states', () => {
        for (let seed = 1; seed <= 2000; seed++) {
            const r = prng(seed);
            const pick = xs => xs[Math.floor(r() * xs.length)];

            // Owned libraries: a random subset, sometimes with junk, sometimes not a list
            let unlocked;
            const shape = r();
            if (shape < 0.05) unlocked = undefined;
            else if (shape < 0.1) unlocked = 'lib_soup';
            else {
                unlocked = IDS.filter(() => r() < 0.4);
                if (r() < 0.2) unlocked.push(pick(JUNK));
            }
            const gs = { unlockedLibraries: unlocked };
            const aiShape = r();
            if (aiShape < 0.3) gs.aiSystem = { creativity: pick(CREATIVITY) };
            else if (aiShape < 0.4) gs.aiSystem = { getEffectiveCreativity: () => 7 };
            // else: no aiSystem at all

            const stage = pick(STAGES);
            const record = { requiresLibrary: pick(REQUIRES) };

            const label = `seed ${seed} unlocked=${JSON.stringify(unlocked)} stage=${JSON.stringify(stage)}`;
            expect(live.stageWorkMultiplier(gs, stage), label).toBe(ref.stageWorkMultiplier(gs, stage));
            expect(live.cleaningBugChance(gs), label).toBe(ref.cleaningBugChance(gs));
            expect(live.trainingXpMultiplier(gs), label).toBe(ref.trainingXpMultiplier(gs));
            expect(live.creativityBonus(gs), label).toBe(ref.creativityBonus(gs));
            expect(live.effectiveCreativity(gs), label).toBe(ref.effectiveCreativity(gs));
            expect(live.libraryRequirementMet(gs, record), `${label} requires=${JSON.stringify(record.requiresLibrary)}`)
                .toBe(ref.libraryRequirementMet(gs, record));
        }
    });
});

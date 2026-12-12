/**
 * Parity: the ProjectSystem.workOnProject tick. The original sequence was:
 * stage work (power, AI, creativity, intelligence, hardware, library),
 * a cleaning-bug roll that halves the work, stage and total progress updates,
 * and the stage completion check. projectWorkTick must give the same values
 * for seeded inputs, with and without a roll.
 */
import { describe, it, expect } from 'vitest';
import { projectWorkTick } from '../../src/js/wasm/core.js';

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

const POWER = [undefined, null, '', 0, 1, 2.5, 10, -3, NaN, 1e6];
const SMALL = [0, 0.5, 1, 1.25, 2, 3];
const PROG = [0, 0.5, 12, 49.5, 50, 100, 1e5];
const MAX = [1, 50, 99.5, 200, 1e4];

describe('project work tick parity (original sequence vs Rust projectWorkTick)', () => {
    it('matches the original sequence for 2000 seeded ticks', () => {
        for (let seed = 1; seed <= 2000; seed++) {
            const r = prng(seed);
            const pick = xs => xs[Math.floor(r() * xs.length)];
            const power = pick(POWER);
            const ai = pick(SMALL), cr = pick(SMALL), intel = pick(SMALL);
            const hw = pick([1, 1.5, 2, 0]), lib = pick([1, 1.2, 0.5]);
            const cleaning = r() < 0.5;
            const hasRng = r() < 0.5;
            const roll = r();
            const chance = pick([0, 0.05, 0.3, 1]);
            const sp = pick(PROG), tp = pick([undefined, 0, 120, 3.5]);
            const max = pick(MAX);

            // Original sequence (same expression order as the Rust rule)
            const base = Math.max(0, ((Number(power) || 0) + ai + cr + intel) * hw * lib);
            const bugged = cleaning && hasRng && roll < chance;
            const effective = bugged ? base * 0.5 : base;
            const stageProgress = Number(sp) + effective;
            const totalProgress = (tp || 0) + effective;

            const got = projectWorkTick({
                workPower: Number(power),
                aiBonus: ai,
                creativityWork: cr,
                intelligenceWork: intel,
                hardwareMultiplier: hw,
                libraryMultiplier: lib,
                isCleaningStage: cleaning,
                roll: cleaning && hasRng ? roll : NaN,
                bugChance: chance,
                stageProgress: Number(sp),
                totalProgress: Number(tp),
                maxProgress: Number(max)
            });
            expect(got.effectiveWork, `seed ${seed} work`).toStrictEqual(effective);
            expect(got.bugged, `seed ${seed} bugged`).toBe(bugged);
            expect(got.stageProgress, `seed ${seed} stage`).toStrictEqual(stageProgress);
            expect(got.totalProgress, `seed ${seed} total`).toStrictEqual(totalProgress);
            expect(got.stageComplete, `seed ${seed} complete`).toBe(stageProgress >= max);
        }
    });
});

/**
 * Parity: AISystem level thresholds (#3064). The frozen reference is the original JS;
 * the live class grows the threshold in Rust (aiNextThreshold for checkLevelUp, and
 * aiThresholdForLevel for saves without xpToNextLevel). JS keeps the level-up stat roll,
 * the XP bookkeeping and the save restore. Seeded level-ups and restores must leave the
 * same state (toStrictEqual), with Math.random pinned for both sides.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { AISystem as RefAI } from './reference/AISystem.js';
import { AISystem as LiveAI } from '../../src/js/game/AISystem.js';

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

const LEVELS = [undefined, null, NaN, -2, 0, 1, 2, 3, 5, 8, 12, '4', 'x'];

describe('AISystem level thresholds parity', () => {
    afterEach(() => vi.restoreAllMocks());

    it('grows the threshold on level-up exactly as the original JS', () => {
        const r = prng(64);
        for (let i = 0; i < 300; i++) {
            const seed = i + 1;
            const threshold = 100 + Math.floor(r() * 2000);
            const start = {
                level: 1 + Math.floor(r() * 9),
                xp: threshold + Math.floor(r() * threshold),
                xpToNextLevel: threshold,
                intelligence: 5,
                speed: 5
            };
            const run = Cls => {
                vi.spyOn(Math, 'random').mockImplementation(prng(seed));
                const ai = new Cls({});
                Object.assign(ai, start);
                ai.checkLevelUp();
                return { level: ai.level, xp: ai.xp, xpToNextLevel: ai.xpToNextLevel, intelligence: ai.intelligence, speed: ai.speed };
            };
            const live = run(LiveAI);
            vi.restoreAllMocks();
            expect(live).toStrictEqual(run(RefAI));
            vi.restoreAllMocks();
        }
    });

    it('derives the threshold from the level on restore exactly as the original JS', () => {
        for (const level of LEVELS) {
            const data = { level, xp: 0 };
            const live = new LiveAI({});
            const ref = new RefAI({});
            live.fromJSON({ ...data });
            ref.fromJSON({ ...data });
            expect(Object.is(live.xpToNextLevel, ref.xpToNextLevel)).toBe(true);
        }
    });
});

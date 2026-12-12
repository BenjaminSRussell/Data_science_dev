/**
 * Parity: AISystem training, processing power and stage modifiers. The frozen
 * reference is the original JS; the live class now runs the XP and level-up
 * arithmetic in Rust (aiTrain), the stage modifiers in Rust (aiStageModifiers)
 * and processing power in Rust (aiProcessingPower). Math.random is pinned to the
 * same seeded sequence for both runs.
 */
import { describe, it, expect, vi } from 'vitest';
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

function scenario(seed) {
    const r = prng(seed * 104729);
    const pick = xs => xs[Math.floor(r() * xs.length)];
    const libs = [];
    if (r() < 0.5) libs.push('lib_tensorflow');
    if (r() < 0.5) libs.push('lib_pytorch');
    return {
        libs,
        level: 1 + Math.floor(r() * 10),
        xp: Math.floor(r() * 600),
        xpToNextLevel: pick([100, 150, 75, NaN, 225]), // 0 hangs the original loop; Rust stops instead (see ai.rs tests)
        intelligence: 1 + Math.floor(r() * 5),
        speed: 1 + Math.floor(r() * 5),
        creativity: 1 + Math.floor(r() * 5),
        hardware: r() < 0.5 ? [] : [{ multiplier: 1 + r() * 2 }, { multiplier: r() * 3 }],
        dataPoints: pick([undefined, 0, 1, 2.5, 10, -3, '4', 25]),
        seed
    };
}

function applyState(ai, s) {
    ai.level = s.level;
    ai.xp = s.xp;
    ai.xpToNextLevel = s.xpToNextLevel;
    ai.intelligence = s.intelligence;
    ai.speed = s.speed;
    ai.creativity = s.creativity;
    ai.hardware = s.hardware.map(h => ({ ...h }));
}

function snapshot(ai) {
    return {
        level: ai.level, xp: ai.xp, xpToNextLevel: ai.xpToNextLevel,
        intelligence: ai.intelligence, speed: ai.speed, creativity: ai.creativity
    };
}

function run(Cls, s) {
    const gameState = { unlockedLibraries: [...s.libs] };
    const ai = new Cls(gameState);
    applyState(ai, s);
    const spy = vi.spyOn(Math, 'random').mockImplementation(prng(s.seed));
    let result;
    try {
        result = ai.train(s.dataPoints);
    } finally {
        spy.mockRestore();
    }
    const stages = [undefined, null, { type: 'cleaning' }, { type: 'modeling' }, { type: 'scraping' }];
    return {
        result,
        state: snapshot(ai),
        power: ai.processingPower,
        rating: ai.intelligenceRating,
        modifiers: stages.map(st => ai.modifiersForStage(st)),
        creativity: ai.getEffectiveCreativity()
    };
}

describe('AISystem parity (original JS vs Rust train, power and modifiers)', () => {
    it('matches the original for 500 seeded states', () => {
        for (let seed = 1; seed <= 500; seed++) {
            const s = scenario(seed);
            const expected = run(RefAI, s);
            const got = run(LiveAI, s);
            expect(got, `seed ${seed}`).toStrictEqual(expected);
        }
    });
});

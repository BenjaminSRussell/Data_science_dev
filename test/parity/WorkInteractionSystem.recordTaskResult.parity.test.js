/**
 * Parity: WorkInteractionSystem.recordTaskResult (#3049). The frozen reference is
 * the original JS; the live method takes the readiness and goodwill arithmetic and
 * the 0..100 clamp from Rust (workBossAfterTask) and keeps the Number() coercions
 * in JS. Seeded star ratings and boss starting values, including missing, NaN,
 * out-of-range and string values, must leave the same boss record.
 */
import { describe, it, expect } from 'vitest';
import { WorkInteractionSystem as RefWork } from './reference/WorkInteractionSystem.js';
import { WorkInteractionSystem as LiveWork } from '../../src/js/game/WorkInteractionSystem.js';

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

const STARS = [undefined, null, NaN, -2, 0, 0.5, 1, 2, 2.5, 3, 3.5, 4, 5, 6, '4', 'x', Infinity];
const BOSS_VALUES = [undefined, null, NaN, -20, 0, 19.5, 50, 99, 100, 140, Infinity];

function pick(r, list) {
    return list[Math.floor(r() * list.length)];
}

describe('WorkInteractionSystem.recordTaskResult parity', () => {
    it('leaves the same boss record as the original JS across 300 seeded sequences', () => {
        for (let seed = 1; seed <= 300; seed++) {
            const r = prng(seed * 23 + 11);
            const ref = new RefWork(null);
            const live = new LiveWork(null);
            const start = {
                relationship: r() < 0.3 ? pick(r, BOSS_VALUES) : r() * 120 - 10,
                promotionReadiness: r() < 0.3 ? pick(r, BOSS_VALUES) : r() * 120 - 10
            };
            ref.boss = { ...start };
            live.boss = { ...start };
            const steps = 2 + Math.floor(r() * 10);
            for (let i = 0; i < steps; i++) {
                const stars = r() < 0.7 ? Math.floor(r() * 6) : pick(r, STARS);
                ref.recordTaskResult(stars);
                live.recordTaskResult(stars);
                expect(live.boss).toStrictEqual(ref.boss);
                expect(Object.is(live.boss.relationship, ref.boss.relationship)).toBe(true);
                expect(Object.is(live.boss.promotionReadiness, ref.boss.promotionReadiness)).toBe(true);
            }
        }
    });

    it('every star value from 0 to 5 matches on fixed boss values', () => {
        for (let stars = 0; stars <= 5; stars++) {
            const ref = new RefWork(null);
            const live = new LiveWork(null);
            ref.boss = { relationship: 50, promotionReadiness: 20 };
            live.boss = { relationship: 50, promotionReadiness: 20 };
            ref.recordTaskResult(stars);
            live.recordTaskResult(stars);
            expect(live.boss).toStrictEqual(ref.boss);
        }
    });
});

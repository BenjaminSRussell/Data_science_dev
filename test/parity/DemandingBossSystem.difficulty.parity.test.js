/**
 * Parity: DemandingBossSystem.calculateDifficulty and calculateDeadline. The
 * frozen reference is the original JS; the live methods do the arithmetic in
 * Rust (bossDifficulty, bossDeadlineDays) and keep the gameplay-setting reads in
 * JS. Seeded demand levels and difficulty settings, including missing, non-finite
 * and out-of-range values, must give the same numbers compared with Object.is.
 */
import { describe, it, expect } from 'vitest';
import { DemandingBossSystem as RefBoss } from './reference/DemandingBossSystem.js';
import { DemandingBossSystem as LiveBoss } from '../../src/js/game/work/DemandingBossSystem.js';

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

const DEMANDS = [undefined, null, NaN, -10, 0, 1, 37.5, 50, 99, 100, 150, '60'];
const SETTING_VALUES = [undefined, NaN, Infinity, -5, 0, 1, 3, 10, 30, 50, 100, 250, '8'];

function gameStateWith(freq, competition) {
    return { gameplaySettings: { settings: { difficulty: { taskFrequency: freq, competition } } } };
}

describe('DemandingBossSystem difficulty and deadline parity', () => {
    it('calculateDifficulty matches the original JS for seeded and edge demand levels', () => {
        const r = prng(77);
        const demands = [...DEMANDS];
        for (let i = 0; i < 500; i++) demands.push(r() * 220 - 20);
        for (const d of demands) {
            const ref = new RefBoss(null);
            const live = new LiveBoss(null);
            ref.demandLevel = d;
            live.demandLevel = d;
            expect(Object.is(live.calculateDifficulty(), ref.calculateDifficulty())).toBe(true);
        }
    });

    it('calculateDeadline matches the original JS across seeded settings and demand levels', () => {
        for (let seed = 1; seed <= 300; seed++) {
            const r = prng(seed * 31 + 7);
            const d = r() < 0.2 ? DEMANDS[Math.floor(r() * DEMANDS.length)] : r() * 120 - 10;
            const freq = r() < 0.3 ? SETTING_VALUES[Math.floor(r() * SETTING_VALUES.length)] : r() * 40 - 5;
            const comp = r() < 0.3 ? SETTING_VALUES[Math.floor(r() * SETTING_VALUES.length)] : r() * 400 - 50;
            const withSettings = r() < 0.8;
            const gs = withSettings ? gameStateWith(freq, comp) : null;
            const ref = new RefBoss(gs);
            const live = new LiveBoss(gs);
            ref.demandLevel = d;
            live.demandLevel = d;
            expect(Object.is(live.calculateDeadline(), ref.calculateDeadline())).toBe(true);
        }
    });

    it('deadlines at the neutral defaults stay at 7 minus demand, and never fall below 1 day', () => {
        const live = new LiveBoss(null);
        live.demandLevel = 50;
        expect(live.calculateDeadline()).toBe(new RefBoss(null).calculateDeadline());
        live.demandLevel = 1000;
        expect(live.calculateDeadline()).toBe(1);
    });
});

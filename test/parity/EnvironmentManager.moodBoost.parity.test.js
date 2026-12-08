/**
 * Parity: EnvironmentManager.applyEventEffect mood_boost energy (#3070). The frozen
 * reference is the original JS; the live method computes the capped energy in Rust
 * (environmentEnergyAfterBoost). JS keeps the maximum lookup, the energy coercion and the
 * message. Seeded energy and maximum values (missing, NaN, string, negative, zero, above
 * the maximum) must leave the same clock and the same message.
 */
import { describe, it, expect } from 'vitest';
import { EnvironmentManager as RefEnv } from './reference/EnvironmentManager.js';
import { EnvironmentManager as LiveEnv } from '../../src/js/game/EnvironmentManager.js';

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

const VALUES = [undefined, null, NaN, -20, 0, 5, 42, 99.5, 100, 150, '30', 'x'];

function boost(Cls, energy, maxEnergy) {
    const gs = { timeManager: { energy, maxEnergy } };
    const env = new Cls(gs);
    const message = env.applyEventEffect({ effect: 'mood_boost' });
    return { message, energy: gs.timeManager.energy };
}

describe('EnvironmentManager.applyEventEffect mood_boost parity', () => {
    it('matches the original JS across seeded energy and maximum values', () => {
        const r = prng(70);
        for (let i = 0; i < 400; i++) {
            const energy = r() < 0.8 ? Math.round(r() * 12000) / 100 - 20 : VALUES[Math.floor(r() * VALUES.length)];
            const maxEnergy = r() < 0.8 ? [60, 80, 100, 120][Math.floor(r() * 4)] : VALUES[Math.floor(r() * VALUES.length)];
            expect(Object.is(boost(LiveEnv, energy, maxEnergy).energy, boost(RefEnv, energy, maxEnergy).energy)).toBe(true);
            expect(boost(LiveEnv, energy, maxEnergy).message).toBe(boost(RefEnv, energy, maxEnergy).message);
        }
    });
});

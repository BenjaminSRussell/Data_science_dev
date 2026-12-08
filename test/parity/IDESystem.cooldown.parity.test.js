/**
 * Parity: IDESystem.getCooldownRemaining (#3069). The frozen reference is the original
 * JS; the live method takes max(0, last day + cooldown - today) from Rust
 * (ideCooldownRemaining). JS keeps the lookup of the last completion and the finite-day
 * guard. Seeded completion histories and clocks (missing, NaN, string and zero days) must
 * give the same remaining cooldown (Object.is).
 */
import { describe, it, expect } from 'vitest';
import { IDESystem as RefIDE } from './reference/IDESystem.js';
import { IDESystem as LiveIDE } from '../../src/js/game/IDESystem.js';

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

const DAYS = [undefined, null, NaN, 0, 1, 5, 40, '7', 'x', Infinity];

function remaining(Cls, { completed, totalDays, projectId }) {
    const ide = new Cls({ timeManager: { totalDays } });
    ide.completedProjects = completed;
    return ide.getCooldownRemaining(projectId);
}

describe('IDESystem.getCooldownRemaining parity', () => {
    it('matches the original JS across seeded histories and clocks', () => {
        const r = prng(69);
        for (let i = 0; i < 400; i++) {
            const completed = Array.from({ length: Math.floor(r() * 5) }, () => ({
                projectId: r() < 0.7 ? 'p1' : 'p2',
                day: r() < 0.85 ? Math.floor(r() * 60) : DAYS[Math.floor(r() * DAYS.length)]
            }));
            const totalDays = r() < 0.9 ? Math.floor(r() * 80) : DAYS[Math.floor(r() * DAYS.length)];
            const input = { completed, totalDays, projectId: 'p1' };
            expect(Object.is(remaining(LiveIDE, input), remaining(RefIDE, input))).toBe(true);
        }
    });
});

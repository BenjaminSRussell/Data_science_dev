/**
 * Parity: IDESystem.submitCode payout and evaluateCode quality cap (#3063). The frozen
 * reference is the original JS; the live class takes the pay (floor of base pay times
 * quality), the XP per skill and the quality cap from Rust (ideProjectPay, ideXpPerSkill,
 * ideQualityCap). JS keeps the template checks, the pattern bonuses, the random draw, the
 * money and XP writes. Seeded submissions drive both sides with the same Math.random
 * sequence; the returned results and the state writes must be identical.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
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

const TEMPLATE = 'def main():\n    pass';
const SNIPPETS = [
    '', '   ', TEMPLATE, 'x = 1', 'import os\ndef main():\n    return 1',
    'def a():\n  pass\ndef b():\n  pass\nprint(1)\nprint(2)\nprint(3)\nprint(4)',
    'function f() { return require("x"); }', 42, null
];

function submit(Cls, seed, { code, basePay, difficulty, skills }) {
    const spy = vi.spyOn(Math, 'random').mockImplementation(prng(seed));
    const now = vi.spyOn(Date, 'now').mockReturnValue(1700000000000);
    try {
        const xp = [];
        const state = {
            money: 100,
            timeManager: { totalDays: 9 },
            characterStats: { addExperience: (s, x) => xp.push([s, x]) }
        };
        const ide = new Cls(state);
        ide.currentProject = { id: 'p', name: 'P', basePay, difficulty, skills, codeTemplate: TEMPLATE };
        const result = ide.submitCode(code);
        return { result, money: state.money, xp, completed: ide.completedProjects };
    } finally {
        spy.mockRestore();
        now.mockRestore();
    }
}

describe('IDESystem submitCode payout parity', () => {
    afterEach(() => vi.restoreAllMocks());

    it('matches the original JS across seeded submissions and project shapes', () => {
        const r = prng(63);
        for (let i = 0; i < 400; i++) {
            const input = {
                code: SNIPPETS[Math.floor(r() * SNIPPETS.length)],
                basePay: Math.floor(r() * 500) + (r() < 0.05 ? 0.5 : 0),
                difficulty: 1 + Math.floor(r() * 5),
                skills: r() < 0.1 ? [] : Array.from({ length: 1 + Math.floor(r() * 3) }, (_, k) => `skill${k}`)
            };
            expect(submit(LiveIDE, i + 1, input)).toStrictEqual(submit(RefIDE, i + 1, input));
        }
    });
});

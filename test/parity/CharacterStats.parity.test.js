/**
 * Parity: the original CharacterStats (frozen in reference/) and the
 * Rust-backed class run the same random sequences of XP grants, ethics
 * changes, alignment checks, next-level costs, derived bonuses, starter stat
 * modifiers and training. Every return value and the full saved state after
 * each step must match. Inputs cover NaN, negatives, zero, fractions and
 * huge amounts that push stats to maxLevel.
 */
import { describe, it, expect } from 'vitest';
import * as ref from './reference/CharacterStats.js';
import * as rust from '../../src/js/game/CharacterStats.js';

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

const AMOUNTS = [undefined, null, NaN, Infinity, -Infinity, -5, 0, 0.4, 1, 7.5, 50, 99, 100, 250, 1000, 1e5, 1e9, '12', ''];
const ETHICS = [undefined, NaN, -150, -100, -40, -30, -29.9, 0, 15, 30, 30.5, 60, 100, 150, '25'];
const STAT_IDS = Object.keys(ref.STATS).concat(['bogus']);
const ACTIVITY_IDS = ref.TRAINING_ACTIVITIES.map(a => a.id).concat(['nope']);

function plan(seed) {
    const r = prng(seed);
    const pick = xs => xs[Math.floor(r() * xs.length)];
    const steps = [];
    const n = 5 + Math.floor(r() * 30);
    for (let i = 0; i < n; i++) {
        const k = r();
        if (k < 0.3) steps.push({ op: 'add', id: pick(STAT_IDS), amount: pick(AMOUNTS) });
        else if (k < 0.4) steps.push({ op: 'ethics', amount: pick(ETHICS) });
        else if (k < 0.45) steps.push({ op: 'alignment' });
        else if (k < 0.52) steps.push({ op: 'next', id: pick(STAT_IDS) });
        else if (k < 0.6) steps.push({ op: 'bonuses' });
        else if (k < 0.7) {
            const mods = {};
            for (const id of STAT_IDS.slice(0, 1 + Math.floor(r() * 6))) mods[id] = pick(AMOUNTS.concat([12.5, 150, -3]));
            steps.push({ op: 'starting', mods });
        } else if (k < 0.85) steps.push({ op: 'train', id: pick(ACTIVITY_IDS) });
        else if (k < 0.92) steps.push({ op: 'details', id: pick(STAT_IDS) });
        else steps.push({ op: 'setEthics', value: pick(ETHICS) });
    }
    return steps;
}

function run(mod, steps) {
    const cs = new mod.CharacterStats();
    const out = [];
    for (const s of steps) {
        switch (s.op) {
            case 'add': out.push(cs.addExperience(s.id, s.amount)); break;
            case 'ethics': cs.modifyEthics(s.amount); out.push(cs.ethics, cs.visuals); break;
            case 'alignment': out.push(cs.getAlignment()); break;
            case 'next': out.push(cs.getXPForNextLevel(s.id)); break;
            case 'bonuses': out.push(cs.getTotalBonuses()); break;
            case 'starting': cs.applyStartingStats(s.mods); out.push(null); break;
            case 'train': out.push(cs.train(s.id)); break;
            case 'details': out.push(cs.getStatDetails(s.id)); break;
            case 'setEthics': cs.ethics = s.value; out.push(null); break;
            default: throw new Error(s.op);
        }
        out.push({ state: { stats: cs.stats, xp: cs.xp, ethics: cs.ethics, visuals: cs.visuals } });
    }
    return out;
}

describe('CharacterStats parity (Rust rules vs original JS)', () => {
    it('same results and state for 2000 random operation sequences', () => {
        for (let seed = 1; seed <= 2000; seed++) {
            const steps = plan(seed);
            expect(run(rust, steps), `seed ${seed}`).toStrictEqual(run(ref, steps));
        }
    });

    it('stat catalog and training activities are identical', () => {
        expect(rust.STATS).toStrictEqual(ref.STATS);
        expect(rust.TRAINING_ACTIVITIES).toStrictEqual(ref.TRAINING_ACTIVITIES);
    });
});

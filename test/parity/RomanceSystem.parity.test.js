/**
 * Parity: RomanceSystem.modifyHappiness and breakUp (divorce cost). The frozen
 * reference is the original JS; the live module computes the score clamp and
 * divorce cost in Rust (romanceClampScore, romanceDivorceCost). Amounts and
 * money include missing, NaN, string, negative and boundary values. Score,
 * money, house level and the breakup result must match exactly (toStrictEqual).
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { RomanceSystem as RefSystem } from './reference/RomanceSystem.js';
import { RomanceSystem as LiveSystem } from '../../src/js/game/RomanceSystem.js';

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

const AMOUNTS = [undefined, null, NaN, Infinity, -Infinity, -600, -1, 0, 0.5, 25, 300, 1000, '20', 'x', true];
const MONEYS = [undefined, null, NaN, -400, 0, 1001, 20000, '8000', 1e12, Infinity];

function makeGameState(money) {
    return { money, timeManager: { totalDays: 12 } };
}

function build(System, gs, score, status, houseLevel) {
    const sys = new System(gs);
    sys.relationshipScore = score;
    sys.relationshipStatus = status;
    sys.partnerId = 'partner';
    sys.houseLevel = houseLevel;
    return sys;
}

describe('RomanceSystem happiness and divorce parity', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('modifyHappiness matches the original JS for every fixed amount', () => {
        for (const amount of AMOUNTS) {
            for (const score of [0, 40, 250, 499.5, 500]) {
                const refGs = makeGameState(0);
                const liveGs = makeGameState(0);
                const ref = build(RefSystem, refGs, score, 'dating', 1);
                const live = build(LiveSystem, liveGs, score, 'dating', 1);
                ref.modifyHappiness(amount);
                live.modifyHappiness(amount);
                expect(live.relationshipScore).toStrictEqual(ref.relationshipScore);
            }
        }
    });

    it('breakUp divorce cost and money match the original JS across 300 seeded cases', () => {
        vi.spyOn(Math, 'random').mockReturnValue(0.5);
        for (let seed = 1; seed <= 300; seed++) {
            const r = prng(seed * 13 + 1);
            const pick = xs => xs[Math.floor(r() * xs.length)];
            const money = r() < 0.15 ? pick(MONEYS) : Math.floor(r() * 90000) - 10000;
            const status = pick(['married', 'dating', 'engaged']);
            const houseLevel = pick([undefined, 0, 1, 3]);
            const refGs = makeGameState(money);
            const liveGs = makeGameState(money);
            const ref = build(RefSystem, refGs, 60, status, houseLevel);
            const live = build(LiveSystem, liveGs, 60, status, houseLevel);
            const refResult = ref.breakUp('mutual');
            const liveResult = live.breakUp('mutual');
            expect(liveResult).toStrictEqual(refResult);
            expect(liveGs.money).toStrictEqual(refGs.money);
            expect(live.houseLevel).toStrictEqual(ref.houseLevel);
        }
    });
});

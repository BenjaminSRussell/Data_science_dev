/**
 * Parity: VisualProgressionSystem (port item 22). Milestones reached, skill points, the current
 * tier and backdrop numbers now come from Rust/WASM (visual_progression.rs). The frozen
 * pre-port class and the live one must unlock the same milestones and tiers, give the same
 * backdrops and saves, and leave the same body classes over seeded runs of game state.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { VisualProgressionSystem } from '../../src/js/game/visual/VisualProgressionSystem.js';
import { ReferenceVisualProgressionSystem } from './reference/VisualProgressionSystem.js';

function prng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a * 1103515245 + 12345) >>> 0;
        return a / 4294967296;
    };
}

const ODD = [NaN, undefined, null, '60000', 'x', Infinity, -0, -5];

function makeState(r) {
    const pick = (xs) => xs[Math.floor(r() * xs.length)];
    const odd = (v) => (r() < 0.12 ? pick(ODD) : v);
    return {
        money: odd(Math.floor(r() * 600000)),
        npcManager: r() < 0.2 ? undefined : { getMetNPCs: () => Array(Math.floor(r() * 25)).fill(0) },
        timeManager: r() < 0.1 ? undefined : { totalDays: odd(Math.floor(r() * 130)) },
        jobSystem: r() < 0.3 ? undefined : { currentJob: { level: odd(Math.floor(r() * 9)) } },
        characterStats: { getAllStats: () => Array.from({ length: 4 }, () => ({ value: odd(Math.floor(r() * 50)) })) },
    };
}

describe('VisualProgressionSystem parity', () => {
    afterEach(() => vi.restoreAllMocks());

    it('unlocks the same milestones and tiers over seeded runs', () => {
        vi.spyOn(Date, 'now').mockReturnValue(1_700_000_000_000);
        for (let i = 0; i < 300; i++) {
            const r = prng(22000 + i);
            const states = [makeState(prng(22000 + i)), makeState(prng(22000 + i))];
            const sys = [new VisualProgressionSystem(states[0]), new ReferenceVisualProgressionSystem(states[1])];
            for (let step = 0; step < 6; step++) {
                const next = r();
                const res = sys.map((v, k) => {
                    document.body.className = '';
                    Object.assign(states[k], makeState(prng(Math.floor(next * 1e9))));
                    const changed = v.checkMilestones();
                    return { changed, stats: v.getCurrentStats(), save: v.toJSON(), tier: v.getCurrentTier(),
                        backdrop: v.getBackgroundUrl('cafe'), body: document.body.className };
                });
                expect(res[0], `run ${i} step ${step}`).toStrictEqual(res[1]);
            }
        }
    });

    it('restores saves and odd tiers the same way', () => {
        vi.spyOn(Date, 'now').mockReturnValue(1_700_000_000_000);
        const saves = [null, {}, { unlockedTiers: ['mid'] }, { unlockedTiers: ['premium', 'bogus'] },
            { unlockedTiers: 'mid', visualUpgrades: [] }, { milestones: { money_10k: { unlocked: 1 } } }];
        for (const save of saves) {
            const res = [VisualProgressionSystem, ReferenceVisualProgressionSystem].map((C) => {
                const v = new C({ money: 0 });
                v.fromJSON(save);
                const out = { save: v.toJSON(), url: v.getBackgroundUrl('park') };
                v.currentTier = 'weird';
                out.weird = v.getBackgroundUrl('park');
                return out;
            });
            expect(res[0]).toStrictEqual(res[1]);
        }
    });
});

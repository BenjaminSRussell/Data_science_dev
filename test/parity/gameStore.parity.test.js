/**
 * Parity: gameStore state rules. The progress clamp in deriveState (rankProgress), the
 * money floor in subtractMoney, the rank cap in incrementRank and
 * getSoftwareQualityMultiplier now come from Rust/WASM (game_store.rs). The frozen
 * reference (reference/gameStore.js) and the live store must agree exactly (Object.is)
 * on seeded inputs, including NaN, ±Infinity, -0, numeric and junk strings, null,
 * undefined, booleans, objects with valueOf, out-of-range and string rank indexes.
 */
import { describe, it, expect } from 'vitest';
import { useGameStore as liveStore, deriveState as liveDerive } from '../../src/js/store/gameStore.js';
import { useGameStore as refStore, deriveState as refDerive } from './reference/gameStore.js';
import { RANKS } from '../../src/js/data/ranks.js';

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

const ODD = [NaN, Infinity, -Infinity, -0, 0, '250', '1e3', 'abc', '', null, undefined, true, false, '  7 '];

/** A value for a numeric field: mostly plain numbers, sometimes JS oddities */
function pickValue(r, scale) {
    const u = r();
    if (u < 0.15) return ODD[Math.floor(r() * ODD.length)];
    if (u < 0.2) {
        const v = Math.round(r() * scale);
        return { valueOf: () => v };
    }
    if (u < 0.6) return Math.round((r() * 1.2 - 0.1) * scale);
    return (r() * 1.4 - 0.2) * scale;
}

function pickRankIndex(r) {
    const u = r();
    if (u < 0.08) return [NaN, '2', '0', undefined, null, 1.5, -1, 'x'][Math.floor(r() * 8)];
    return Math.floor(r() * (RANKS.length + 4)) - 2;
}

const SOFTWARE = ['soft_ide_pro', 'soft_automl', 'soft_cloud_basic', 'soft_enterprise_db', 'soft_neural_arch'];

const same = (a, b) => Object.is(a, b);

describe('gameStore parity', () => {
    it('deriveState matches the frozen JS over seeded states', () => {
        const r = prng(1035);
        const hits = { inside: 0, floor: 0, ceiling: 0, nan: 0, topRank: 0, rated: 0 };
        for (let i = 0; i < 4000; i++) {
            const rankIndex = pickRankIndex(r);
            const base = RANKS[Math.max(0, Math.min(RANKS.length - 1, Math.floor(Number(rankIndex)) || 0))].repRequired;
            const reputation = r() < 0.7 ? base + (r() * 1.6 - 0.3) * 1500 : pickValue(r, 6000);
            const totalRatings = r() < 0.3 ? 0 : Math.floor(r() * 50);
            const state = { rankIndex, reputation, totalRatings, ratingSum: totalRatings * r() * 5 };
            const ref = refDerive(state);
            const live = liveDerive(state);
            expect(live.currentRank).toBe(ref.currentRank);
            expect(live.nextRank).toBe(ref.nextRank);
            expect(same(live.progressToNextRank, ref.progressToNextRank)).toBe(true);
            expect(same(live.averageRating, ref.averageRating)).toBe(true);
            const p = ref.progressToNextRank;
            if (!ref.nextRank) hits.topRank++;
            else if (Number.isNaN(p)) hits.nan++;
            else if (p === 0) hits.floor++;
            else if (p === 100) hits.ceiling++;
            else hits.inside++;
            if (totalRatings > 0) hits.rated++;
        }
        for (const [key, count] of Object.entries(hits)) expect(count, key).toBeGreaterThan(20);
    });

    it('deriveState throws the same way on a BigInt or Symbol reputation', () => {
        for (const reputation of [10n, Symbol('rep')]) {
            const state = { rankIndex: 0, reputation, totalRatings: 0, ratingSum: 0 };
            expect(() => refDerive(state)).toThrow(TypeError);
            expect(() => liveDerive(state)).toThrow(TypeError);
        }
    });

    it('subtractMoney matches the frozen JS over seeded amounts', () => {
        const r = prng(1032);
        const hits = { positive: 0, floored: 0, nan: 0 };
        for (let i = 0; i < 3000; i++) {
            const money = pickValue(r, 2000);
            const amount = pickValue(r, 2000);
            refStore.setState({ money });
            liveStore.setState({ money });
            refStore.getState().subtractMoney(amount);
            liveStore.getState().subtractMoney(amount);
            const want = refStore.getState().money;
            expect(same(liveStore.getState().money, want)).toBe(true);
            if (Number.isNaN(want)) hits.nan++;
            else if (want === 0) hits.floored++;
            else hits.positive++;
        }
        for (const [key, count] of Object.entries(hits)) expect(count, key).toBeGreaterThan(20);
    });

    it('incrementRank matches the frozen JS over seeded rank indexes', () => {
        const r = prng(1613);
        const hits = { stepped: 0, capped: 0, odd: 0 };
        for (let i = 0; i < 3000; i++) {
            const rankIndex = r() < 0.15 ? pickValue(r, RANKS.length) : pickRankIndex(r);
            const reputation = pickValue(r, 6000);
            refStore.setState({ rankIndex, reputation });
            liveStore.setState({ rankIndex, reputation });
            refStore.getState().incrementRank();
            liveStore.getState().incrementRank();
            const ref = refStore.getState();
            const live = liveStore.getState();
            expect(same(live.rankIndex, ref.rankIndex)).toBe(true);
            expect(live.currentRank).toBe(ref.currentRank);
            expect(same(live.progressToNextRank, ref.progressToNextRank)).toBe(true);
            if (typeof rankIndex !== 'number' || !Number.isInteger(rankIndex)) hits.odd++;
            else if (ref.rankIndex === RANKS.length - 1 && rankIndex >= RANKS.length - 1) hits.capped++;
            else hits.stepped++;
        }
        for (const [key, count] of Object.entries(hits)) expect(count, key).toBeGreaterThan(20);
    });

    it('getSoftwareQualityMultiplier matches the frozen JS for every software combination', () => {
        const r = prng(1872);
        const combos = new Set();
        for (let i = 0; i < 2000; i++) {
            const owned = SOFTWARE.filter(() => r() < 0.5);
            const items = [...owned, ...(r() < 0.3 ? ['soft_ide', 'chart_scatter'] : [])];
            // A string purchasedItems still answers includes() (substring), as before
            const purchasedItems = r() < 0.05 ? items.join(',') : items;
            refStore.setState({ purchasedItems });
            liveStore.setState({ purchasedItems });
            const want = refStore.getState().getSoftwareQualityMultiplier();
            const got = liveStore.getState().getSoftwareQualityMultiplier();
            expect(Object.keys(got)).toEqual(Object.keys(want));
            for (const key of Object.keys(want)) expect(same(got[key], want[key])).toBe(true);
            combos.add(owned.join('|'));
        }
        expect(combos.size).toBe(32);
    });
});

/**
 * Parity: seeded random submissions, saved entries and lists through the
 * original JS Portfolio (frozen in reference/) and the Rust/WASM-backed one.
 * Every entry, migration, list, filter, domain list, stats value, export and
 * rendered modal must stay identical.
 *
 * Not generated (documented in the PR): non-string domains and non-numeric
 * star values on entries that the game never writes (only hand-edited or
 * newer-schema saves could carry them).
 */
import { describe, it, expect } from 'vitest';
import * as js from './reference/Portfolio.js';
import * as rust from '../../src/js/game/Portfolio.js';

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

const NUMS = [0, 1, 2.5, 3.5, 4, 5, 6, -1, -0.4, 0.49999, 88.4, 77.6, 84.5, 1e6, NaN, Infinity, -Infinity, undefined, null, '4', '2000', 'abc', ''];
const TEXT = ['ds_0001', 'ds_0021', 'Loan Default Risk', 'x', '', undefined, null, 0, 7, 'finance', 'healthcare', 'general', 'Zeta', 'alpha'];
const DOMAINS = ['finance', 'healthcare', 'general', 'Zeta', 'alpha', 'all', ''];

function randomConfig(r, pick) {
    const cfg = {};
    if (r() < 0.8) cfg.type = pick(['line', 'bar', 'pie', undefined, 7]);
    if (r() < 0.6) cfg.palette = pick(['corporate', 'vivid', null]);
    if (r() < 0.6) cfg.showLegend = pick([true, false, undefined]);
    if (r() < 0.6) cfg.showGrid = pick([true, false]);
    if (r() < 0.5) cfg.showDataLabels = pick([true, false]);
    if (r() < 0.5) cfg.title = pick(['Loan risk', '', undefined, 'Ünïcode ★']);
    if (r() < 0.3) cfg.extra = 'dropped';
    return cfg;
}

function randomTask(r, pick) {
    if (r() < 0.05) return pick([undefined, null]);
    const t = {};
    if (r() < 0.9) t.id = pick(TEXT);
    if (r() < 0.7) t.name = pick(TEXT);
    if (r() < 0.3) t.title = pick(TEXT);
    if (r() < 0.7) t.domain = pick(DOMAINS);
    if (r() < 0.8) t.difficulty = pick(NUMS);
    return t;
}

function randomScore(r, pick) {
    if (r() < 0.05) return pick([undefined, null]);
    const s = {};
    if (r() < 0.9) s.stars = pick(NUMS);
    if (r() < 0.8) s.chartAppropriateness = pick(NUMS);
    if (r() < 0.8) s.visualClarity = pick(NUMS);
    if (r() < 0.8) s.dataAccuracy = pick(NUMS);
    if (r() < 0.8) s.rawScore = pick(NUMS);
    if (r() < 0.8) s.moneyEarned = pick(NUMS);
    return s;
}

/** Saved-entry shapes: current, v0 (unversioned), newer, junk */
function randomRaw(r, pick) {
    const k = r();
    if (k < 0.05) return pick([null, undefined, 'x', 3, [1]]);
    if (k < 0.15) return { schemaVersion: pick([2, 9, 1.5, '1', undefined]), taskId: pick(TEXT), fancy: true };
    const raw = {};
    if (r() < 0.9) raw.taskId = pick(TEXT);
    if (r() < 0.7) raw.taskName = pick(TEXT);
    if (r() < 0.6) raw.domain = pick(DOMAINS);
    if (r() < 0.6) raw.difficulty = pick(NUMS);
    if (r() < 0.6) raw.chartConfig = randomConfig(r, pick);
    if (r() < 0.6) raw.stars = pick(NUMS);
    if (r() < 0.6) raw.scores = r() < 0.9 ? { chartAppropriateness: pick(NUMS), visualClarity: pick(NUMS), dataAccuracy: pick(NUMS), rawScore: pick(NUMS) } : pick([null, 'x', 4]);
    if (r() < 0.5) raw.moneyEarned = pick(NUMS);
    if (r() < 0.5) raw.day = pick(NUMS);
    if (r() < 0.5) raw.submittedAt = pick(NUMS);
    if (r() < 0.2) raw.timestamp = pick(NUMS);
    if (r() < 0.2) raw.schemaVersion = pick([0, 1, undefined, 0.5, NaN]);
    return raw;
}

const NOW = 1_700_000_000_000;

describe('Portfolio parity (Rust rules vs original JS)', () => {
    it('makePortfolioEntry matches for random submissions', () => {
        for (let seed = 1; seed <= 2000; seed++) {
            const r = prng(seed);
            const pick = xs => xs[Math.floor(r() * xs.length)];
            const task = randomTask(r, pick);
            const cfg = r() < 0.1 ? pick([undefined, null]) : randomConfig(r, pick);
            const score = randomScore(r, pick);
            const opts = r() < 0.2 ? undefined : { day: pick(NUMS), now: pick(NUMS.filter(n => n !== undefined)) };
            const want = js.makePortfolioEntry(task, cfg, score, opts ?? { now: NOW });
            const got = rust.makePortfolioEntry(task, cfg, score, opts ?? { now: NOW });
            expect(got, `seed ${seed}`).toStrictEqual(want);
            expect(JSON.stringify(got), `seed ${seed}`).toBe(JSON.stringify(want));
        }
    });

    it('migratePortfolioEntry matches for random saved entries', () => {
        for (let seed = 1; seed <= 3000; seed++) {
            const r = prng(seed + 100000);
            const pick = xs => xs[Math.floor(r() * xs.length)];
            const raw = randomRaw(r, pick);
            const want = js.migratePortfolioEntry(raw);
            const got = rust.migratePortfolioEntry(raw);
            expect(got, `seed ${seed}`).toStrictEqual(want);
        }
    });

    it('normalize, add and export match for random lists', () => {
        for (let seed = 1; seed <= 600; seed++) {
            const r = prng(seed + 200000);
            const pick = xs => xs[Math.floor(r() * xs.length)];
            const n = Math.floor(r() * 130);
            const list = Array.from({ length: n }, () => randomRaw(r, pick));
            expect(rust.normalizePortfolio(list), `seed ${seed}`).toStrictEqual(js.normalizePortfolio(list));
            expect(rust.exportPortfolioJSON(list, NOW), `seed ${seed}`).toBe(js.exportPortfolioJSON(list, NOW));

            const entry = js.makePortfolioEntry({ id: 'e', name: 'n' }, {}, { stars: 3 }, { now: NOW });
            expect(rust.addPortfolioEntry(list, entry), `seed ${seed}`).toStrictEqual(js.addPortfolioEntry(list, entry));
            expect(rust.addPortfolioEntry(undefined, entry)).toStrictEqual(js.addPortfolioEntry(undefined, entry));
        }
    });

    it('filter, domains, stats and the modal match for random normalized lists', () => {
        for (let seed = 1; seed <= 800; seed++) {
            const r = prng(seed + 300000);
            const pick = xs => xs[Math.floor(r() * xs.length)];
            const n = Math.floor(r() * 40);
            // What the game stores: entries built by makePortfolioEntry
            const list = Array.from({ length: n }, () => js.makePortfolioEntry(
                randomTask(r, pick), randomConfig(r, pick), { ...randomScore(r, pick), stars: pick([1, 2, 3, 4, 5, 2.5, 7, 0]) },
                { day: Math.floor(r() * 99), now: NOW + Math.floor(r() * 1e6) }
            ));
            const domain = pick(['all', 'finance', 'healthcare', 'general', '', undefined, null]);
            const minStars = pick([undefined, 0, 1, 2, 3, 4.5, 5, null]);

            expect(rust.filterPortfolio(list, { domain, minStars }), `seed ${seed}`).toStrictEqual(js.filterPortfolio(list, { domain, minStars }));
            expect(rust.filterPortfolio(list), `seed ${seed}`).toStrictEqual(js.filterPortfolio(list));
            expect(rust.portfolioDomains(list)).toStrictEqual(js.portfolioDomains(list));
            expect(rust.portfolioStats(list)).toStrictEqual(js.portfolioStats(list));
            expect(rust.renderPortfolioHTML(list, { domain, minStars })).toBe(js.renderPortfolioHTML(list, { domain, minStars }));
        }
    });

    it('exports the same constants', () => {
        expect(rust.PORTFOLIO_SCHEMA_VERSION).toBe(js.PORTFOLIO_SCHEMA_VERSION);
        expect(rust.PORTFOLIO_MAX).toBe(js.PORTFOLIO_MAX);
    });
});

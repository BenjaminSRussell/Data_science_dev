/**
 * Parity: random tasks, charts and game states through the original JS
 * EconomySystem (frozen in reference/) and the Rust/WASM-backed one, with
 * Math.random and Date.now fed the same seeded streams. Every public method's
 * result, and the game state afterwards, must be identical.
 */
import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import * as js from './reference/EconomySystem.js';
import * as rust from '../../src/js/game/EconomySystem.js';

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

const CHARTS = ['bar', 'line', 'pie', 'scatter', 'doughnut', 'radar', 'polarArea', 'area', '', undefined];
const DATA_TYPES = ['quarterly_sales', 'monthly_revenue', 'product_comparison', 'category_breakdown', 'trend_analysis',
    'customer_demographics', 'performance_metrics', 'default', 'unknown_type', undefined];
const PERKS = ['time_bonus', 'boss_favor', 'bonus_multiplier', 'rep_boost', 'bargain_hunter', 'insight'];
const VEHICLE_IDS = ['walking', 'bus_pass', 'used_car', 'sedan', 'sports_car', 'luxury_car', 'hoverboard', undefined];
const WORDS = ['Customer', 'churn', 'Revenue', 'forecast', 'regional', 'sales', 'data', 'analysis', 'model', 'Q3', 'growth', 'ÉLAN', 'report'];
const TITLES = [undefined, null, '', '   ', '　﻿', 'Customer churn by region', 'Data analysis', 'Sales growth Q3', 'x', 'REGIONAL  revenue!'];

// Builds the same fixture for both runs from a seed (fresh objects each time)
function fixture(seed) {
    const r = prng(seed);
    const pick = xs => xs[Math.floor(r() * xs.length)];
    const maybe = (p, v) => (r() < p ? v : undefined);
    const sub = xs => xs.filter(() => r() < 0.3);
    const words = n => Array.from({ length: n }, () => pick(WORDS)).join(' ');

    const software = {
        chartAppropriateness: pick([1, 1.1, 1.25, 0.9, undefined]),
        visualClarity: pick([1, 1.05, 1.3]),
        dataAccuracy: pick([1, 1.15, '1.2', null]),
        speedBonus: pick([0, 0.1, 0.25, -0.5, undefined, NaN])
    };
    const clientPay = pick([undefined, 0, 10, 25, -5, NaN, '15']);
    const gameState = {
        rankIndex: pick([0, 1, 2, 3, 4, 5, 6, undefined, '4']),
        unlockedPerks: maybe(0.8, sub(PERKS)),
        officeEventBonus: pick([undefined, null, 1, 1.5, 2, '1.25', 0.5]),
        totalRatings: pick([0, 5, undefined]),
        ratingSum: pick([0, 17, undefined]),
        perfectScores: pick([0, 2]),
        currentLocation: pick(['home', 'office', undefined]),
        worldMap: maybe(0.8, { currentVehicle: pick(VEHICLE_IDS) }),
        money: 1000,
        getSoftwareQualityMultiplier: () => software,
        characterStats: maybe(0.7, { getTotalBonuses: () => ({ clientPay }) })
    };
    const optimal = maybe(0.85, sub(CHARTS.slice(0, 7)));
    const task = {
        name: words(1 + Math.floor(r() * 3)),
        subdomain: maybe(0.5, words(1)),
        difficulty: pick([1, 3, 5, 7, 8, 9, 10, '8', undefined]),
        timeLimit: pick([0, 60, 120, 300, undefined, -5]),
        startTime: maybe(0.6, 1_000_000 - Math.floor(r() * 400_000)),
        potentialReward: pick([100, 250, 999.5, 0, undefined, '300', 1234]),
        optimalChartTypes: optimal,
        acceptableChartTypes: maybe(0.5, sub(CHARTS.slice(0, 7))),
        template: maybe(0.8, { dataType: pick(DATA_TYPES), acceptableChartTypes: maybe(0.5, sub(CHARTS.slice(0, 7))) }),
        requirements: maybe(0.5, { chartType: maybe(0.6, pick(CHARTS)), xField: maybe(0.5, 'month'), yField: maybe(0.5, 'revenue') }),
        boss: maybe(0.85, {
            strictness: pick([1, 1.3, 0.8, 0, -1, undefined, '1.2']),
            preferences: maybe(0.8, {
                likesChartTypes: maybe(0.8, sub(CHARTS.slice(0, 7))),
                dislikesChartTypes: maybe(0.8, sub(CHARTS.slice(0, 7))),
                valuesCreativity: r() < 0.4,
                valuesClarity: r() < 0.4
            })
        })
    };
    const chart = {
        type: pick(CHARTS),
        chartType: maybe(0.2, pick(CHARTS)),
        title: pick(TITLES),
        showLegend: r() < 0.5,
        showGrid: r() < 0.5,
        showDataLabels: r() < 0.4,
        palette: pick([undefined, 'corporate', 'vivid', '']),
        xField: maybe(0.4, pick(['month', 'region'])),
        yField: maybe(0.4, pick(['revenue', 'count'])),
        datasets: maybe(0.4, r() < 0.7 ? [{}] : []),
        data: maybe(0.3, [1, 2])
    };
    const item = { id: pick(['perk_bargain_hunter', 'coffee', 'laptop']), price: pick([100, 250, 999, '80', undefined]) };
    const rank = pick([undefined, null, { salaryMultiplier: 1.5 }, { salaryMultiplier: 0 }, { salaryMultiplier: '2' }, { salaryMultiplier: -1 }, {}]);
    return { gameState, task, chart, item, rank, income: pick([0, -10, 150, 500, 962, 1500, 1923, 5000, 1234.56, '700', undefined]) };
}

// One Math.random / Date.now mock for the whole file, reading the current stream
let stream = Math.random;

// Everything observable about a run, with random/clock streams reset per run
function run(mod, seed) {
    const f = fixture(seed);
    const random = prng(seed * 7 + 1);
    stream = random;
    const E = mod.EconomySystem;
    const eco = new E(f.gameState);
    const out = {};
    const safe = (k, fn) => {
        try {
            out[k] = fn();
        } catch (e) {
            out[k] = `throws ${e.constructor.name}`;
        }
    };
    safe('evaluateChart', () => {
        const res = eco.evaluateChart(f.task, f.chart);
        delete res.softwareMultipliers;
        return res;
    });
    safe('appropriateness', () => eco.scoreChartAppropriateness(f.task, f.chart));
    safe('clarity', () => eco.scoreVisualClarity(f.chart));
    safe('accuracy', () => eco.scoreDataAccuracy(f.task, f.chart));
    safe('topTier', () => E.topTierAccuracy(f.task, f.chart));
    safe('titleNamesSubject', () => E.titleNamesSubject(f.chart.title, f.task));
    safe('bossTaste', () => E.bossTaste(f.task.boss, f.chart));
    safe('timeLimit', () => eco.getEffectiveTimeLimit(f.task));
    safe('money', () => [1, 2, 3, 4, 5, 0, 2.5].map(s => eco.calculateMoneyReward(f.task, s)));
    safe('rep', () => [1, 2, 3, 4, 5, 0, '3'].map(s => eco.calculateRepReward(s)));
    safe('stars', () => [95, 90, 89.99, 75, 55, 40, 39.9, -1, NaN, '80', null].map(s => eco.scoreToStars(s)));
    safe('price', () => eco.getItemPrice(f.item));
    safe('salary', () => E.salaryMultiplierFor(f.rank));
    safe('tax', () => eco.calculateTax(f.income));
    safe('transport', () => eco.getTransportationCost());
    safe('daily', () => eco.getDailyExpenses());
    safe('finances', () => eco.processDailyFinances());
    safe('rangeText', () => E.rewardRangeText(f.task.potentialReward));
    safe('insight', () => mod.insightHint(f.gameState, f.task));
    // Plain data only (the stub functions are fixture plumbing)
    out.state = Object.fromEntries(Object.entries(f.gameState).filter(([, v]) => typeof v !== 'function' && v !== f.gameState.characterStats));
    out.randomCallsLeft = random();
    return out;
}

describe('EconomySystem parity (JS original vs Rust/WASM)', () => {
    beforeAll(() => {
        vi.spyOn(Math, 'random').mockImplementation(() => stream());
        vi.spyOn(Date, 'now').mockReturnValue(1_000_000);
    });
    afterAll(() => vi.restoreAllMocks());

    it('same static constants', () => {
        for (const k of Object.keys(js.EconomySystem)) {
            expect(rust.EconomySystem[k], k).toEqual(js.EconomySystem[k]);
        }
        expect(new rust.EconomySystem({}).getChartAppropriatenessMatrix()).toEqual(new js.EconomySystem({}).getChartAppropriatenessMatrix());
    });

    it('random tasks, charts and game states', () => {
        for (let seed = 1; seed <= 3000; seed++) {
            const a = run(js, seed);
            const b = run(rust, seed);
            // Cheap check first; the labelled deep diff only on a mismatch
            if (JSON.stringify(b) !== JSON.stringify(a)) expect(b, `seed ${seed}`).toEqual(a);
            else expect(b).toEqual(a);
        }
    });

    it('tax and stars on a dense grid', () => {
        const a = new js.EconomySystem({});
        const b = new rust.EconomySystem({});
        for (let x = -50; x <= 6000; x += 0.25) {
            expect(b.calculateTax(x), String(x)).toBe(a.calculateTax(x));
        }
        for (let x = -5; x <= 105; x += 0.01) {
            expect(b.scoreToStars(x)).toBe(a.scoreToStars(x));
        }
    });
});

/**
 * Parity: QuotronTicker change style, change percent and scroll wrap now come from
 * Rust/WASM (quotronChangeStyle, quotronChangePercent, quotronWrapScroll,
 * quotronStepScroll in quotron_ticker.rs). The frozen JS (reference/QuotronTicker.js)
 * and the live class must render the same HTML and move the scroll the same way on
 * seeded quotes and positions, including NaN, missing, string, null and boolean
 * changes, and zero, odd and NaN scroll widths.
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { QuotronTicker } from '../../src/js/game/QuotronTicker.js';
import { QuotronTicker as ReferenceTicker } from './reference/QuotronTicker.js';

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

const ODD_CHANGES = [0, -0, NaN, undefined, null, '0.05', '-0.2', 'abc', '', true, false,
    Infinity, -Infinity, 1e-9, -1e-9, 0.005, -0.005, 0.00005, 12.3456, [], [-0.1], { valueOf: () => -0.3 }];

function changeFor(r) {
    const k = r();
    if (k < 0.2) return ODD_CHANGES[Math.floor(r() * ODD_CHANGES.length)];
    if (k < 0.6) return (r() - 0.5) * 0.2;
    return Math.round((r() - 0.5) * 2000) / 10000;
}

function quotes(r) {
    return Array.from({ length: Math.floor(r() * 8) }, (_, i) => ({
        ticker: `T${Math.floor(r() * 1000)}`,
        price: r() < 0.05 ? NaN : Math.round(r() * 1e6) / 100,
        changePct: changeFor(r),
        market: ['NYSE', 'NASDAQ', 'LSE'][i % 3],
    }));
}

function contentWithWidth(width) {
    const el = document.createElement('div');
    Object.defineProperty(el, 'scrollWidth', { value: width });
    return el;
}

function widthFor(r) {
    const k = r();
    if (k < 0.05) return NaN;
    if (k < 0.15) return 0;
    return Math.floor(r() * 400) + (r() < 0.5 ? 0.5 : 0);
}

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('QuotronTicker parity', () => {
    it('update() renders the same HTML and scroll reset as the frozen JS', () => {
        const r = prng(9021);
        let gains = 0, losses = 0, resets = 0;
        for (let i = 0; i < 2000; i++) {
            const items = quotes(r);
            const width = widthFor(r);
            const position = r() < 0.1 ? NaN : Math.floor(r() * 300);
            const run = (Cls) => {
                const self = {
                    stockMarket: { getRecentChanges: () => items },
                    tickerContent: contentWithWidth(width),
                    scrollPosition: position,
                    tickerItems: [],
                };
                Cls.prototype.update.call(self);
                return { html: self.tickerContent.innerHTML, pos: self.scrollPosition };
            };
            const live = run(QuotronTicker);
            const ref = run(ReferenceTicker);
            expect(live.html).toBe(ref.html);
            expect(Object.is(live.pos, ref.pos)).toBe(true);
            gains += (ref.html.match(/positive/g) || []).length;
            losses += (ref.html.match(/negative/g) || []).length;
            if (ref.pos === 0 && position !== 0) resets++;
        }
        // Non-vacuity: both styles and the reset branch were exercised
        expect(gains).toBeGreaterThan(1000);
        expect(losses).toBeGreaterThan(1000);
        expect(resets).toBeGreaterThan(100);
    });

    it('animate() advances and wraps the scroll the same as the frozen JS', () => {
        vi.stubGlobal('requestAnimationFrame', () => 1);
        const r = prng(4477);
        let wraps = 0, steps = 0;
        for (let i = 0; i < 5000; i++) {
            const width = widthFor(r);
            const position = r() < 0.03 ? NaN : Math.floor(r() * 250) + (r() < 0.2 ? 0.25 : 0);
            const run = (Cls) => {
                const self = {
                    isRunning: true,
                    container: { isConnected: true, closest: () => null },
                    scrollWrapper: { scrollLeft: -1 },
                    tickerContent: { scrollWidth: width },
                    scrollPosition: position,
                };
                Cls.prototype.animate.call(self);
                return [self.scrollPosition, self.scrollWrapper.scrollLeft];
            };
            const live = run(QuotronTicker);
            const ref = run(ReferenceTicker);
            expect(Object.is(live[0], ref[0])).toBe(true);
            expect(Object.is(live[1], ref[1])).toBe(true);
            if (ref[0] === 0) wraps++; else steps++;
        }
        expect(wraps).toBeGreaterThan(500);
        expect(steps).toBeGreaterThan(500);
    });
});

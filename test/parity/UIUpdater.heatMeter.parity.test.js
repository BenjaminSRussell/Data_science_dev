/**
 * Parity: UIUpdater.updateHeatMeter heat display (#3075). Method-level harness on the
 * jsdom DOM: the live and frozen methods run against the same heat-meter markup with a
 * stub `this` (gameState.crimeSystem). The heat is floored and clamped to 0..100 in Rust
 * (heatDisplay); JS keeps the crime-system read, the DOM writes and the investigation
 * toggle. Seeded heat values (fractional, negative, above 100, strings, NaN, missing)
 * must leave identical DOM (outerHTML) after each call.
 */
import { describe, it, expect } from 'vitest';
import { UIUpdater as RefUI } from './reference/UIUpdater.js';
import { UIUpdater as LiveUI } from '../../src/js/ui/UIUpdater.js';

const MARKUP = `
  <span id="heat-value"></span>
  <div id="heat-meter-bar"></div>
  <div id="heat-meter-fill"></div>
  <div id="heat-investigation" class="hidden"></div>
  <span id="jail-heat-value"></span>`;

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

const HEATS = [undefined, null, NaN, 0, -4, 0.5, 42.9, 99.99, 100, 150, '37.5', 'x'];

function snapshot(Cls, heat, investigated) {
    document.body.innerHTML = MARKUP;
    // UIUpdater exposes gameState as a getter, so the stub `this` is a plain object
    const ui = { gameState: { crimeSystem: { heat, isUnderInvestigation: investigated } } };
    Cls.prototype.updateHeatMeter.call(ui);
    return document.body.innerHTML;
}

describe('UIUpdater.updateHeatMeter parity', () => {
    it('leaves the same meter markup as the original JS across seeded heat values', () => {
        const r = prng(75);
        for (let i = 0; i < 300; i++) {
            const heat = r() < 0.8 ? Math.round(r() * 15000) / 100 - 20 : HEATS[Math.floor(r() * HEATS.length)];
            const investigated = r() < 0.5;
            expect(snapshot(LiveUI, heat, investigated)).toBe(snapshot(RefUI, heat, investigated));
        }
    });
});

/**
 * Parity: GameplaySettings numeric clamp (item 11). The range clamp now comes from Rust/WASM
 * (gameplayClampSetting). setSetting must store exactly the frozen clamp for every ranged
 * difficulty setting, over boundaries, out-of-range values, numeric strings and a seeded sweep.
 */
import { describe, it, expect } from 'vitest';
import { GameplaySettings } from '../../src/js/game/settings/GameplaySettings.js';
import { referenceClamp } from './reference/GameplaySettingsClamp.js';

const RANGES = { bossDemand: [0, 100], taskFrequency: [1, 10], competition: [0, 100] };
const EDGE = [-500, -1, 0, 0.5, 1, 1.5, 9.99, 10, 10.01, 50, 99.9, 100, 100.5, 1000];

describe('GameplaySettings clamp parity', () => {
    it('setSetting stores the frozen clamp at every edge value for each ranged key', () => {
        for (const [key, [min, max]] of Object.entries(RANGES)) {
            for (const v of EDGE) {
                const gs = new GameplaySettings();
                expect(gs.setSetting('difficulty', key, v)).toBe(true);
                expect(gs.getSetting('difficulty', key)).toBe(referenceClamp(v, min, max));
            }
        }
    });

    it('setSetting matches the frozen clamp over a seeded sweep, including numeric strings', () => {
        let a = 1111;
        for (let i = 0; i < 1000; i++) {
            a = (a * 1103515245 + 12345) >>> 0;
            const key = Object.keys(RANGES)[a % 3];
            const [min, max] = RANGES[key];
            const v = ((a >>> 4) % 30000) / 100 - 100;
            const gs = new GameplaySettings();
            gs.setSetting('difficulty', key, v);
            expect(gs.getSetting('difficulty', key)).toBe(referenceClamp(v, min, max));
            const gs2 = new GameplaySettings();
            gs2.setSetting('difficulty', key, String(v));
            expect(gs2.getSetting('difficulty', key)).toBe(referenceClamp(v, min, max));
        }
    });
});

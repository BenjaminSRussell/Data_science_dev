/**
 * Parity: MapHelpers vehicle resale price and grid percent (item 29). Both now come from Rust/WASM
 * (mapVehicleSalePrice, mapGridPercent). The live vehicleSalePrice and playerMarkerPercent must
 * match the frozen JS over edge prices and positions, and a seeded sweep.
 */
import { describe, it, expect } from 'vitest';
import { vehicleSalePrice, playerMarkerPercent } from '../../src/js/helpers/MapHelpers.js';
import { referenceSalePrice, referencePercent } from './reference/MapHelperNumbers.js';

const PRICES = [0, 1, 2, 999, 1000, 1001, 12345.67, -40, NaN, Infinity];

describe('MapHelpers numeric parity', () => {
    it('vehicleSalePrice matches the frozen JS over edge prices', () => {
        for (const p of PRICES) {
            expect(vehicleSalePrice(p)).toBe(referenceSalePrice(p));
        }
    });

    it('playerMarkerPercent matches the frozen JS over positions and grid sizes', () => {
        const game = (size) => ({ unifiedMapSystem: { gridSize: size } });
        for (const size of [1, 10, 30, 64]) {
            for (const x of [0, 1, 7, 15, 29, 30, 63.5]) {
                const got = playerMarkerPercent(game(size), { x, y: x });
                expect(got.x).toBe(referencePercent(x, size));
                expect(got.y).toBe(referencePercent(x, size));
            }
        }
        let a = 1515;
        for (let i = 0; i < 500; i++) {
            a = (a * 1103515245 + 12345) >>> 0;
            const size = 10 + (a % 50);
            const x = (a >>> 4) % size;
            const y = (a >>> 9) % size;
            const got = playerMarkerPercent(game(size), { x, y });
            expect(got.x).toBe(referencePercent(x, size));
            expect(got.y).toBe(referencePercent(y, size));
        }
    });
});

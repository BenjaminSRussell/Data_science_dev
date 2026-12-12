/**
 * Parity: MapZoneSystem.isInZone and getZonesInRect (round 14). The rectangle tests now come
 * from Rust/WASM (zonePointInBounds, zoneRectsOverlap). The frozen JS expressions and the live
 * methods must agree on seeded zones and query points and rectangles, including NaN and
 * inverted bounds.
 */
import { describe, it, expect } from 'vitest';
import { MapZoneSystem } from '../../src/js/game/MapZoneSystem.js';
import { referencePointInZone, referenceOverlap } from './reference/MapZoneBounds.js';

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

const pick = (r) => Math.floor(r() * 21) - 5 + (r() < 0.05 ? NaN : 0);

describe('MapZoneSystem bounds parity', () => {
    it('isInZone matches the frozen JS over seeded zones and points', () => {
        const r = prng(3141);
        for (let i = 0; i < 2000; i++) {
            const zone = { id: `z${i}`, bounds: { minX: pick(r), maxX: pick(r), minY: pick(r), maxY: pick(r) } };
            const stub = { getZoneById: (id) => (id === zone.id ? zone : null) };
            const x = pick(r), y = pick(r);
            expect(MapZoneSystem.prototype.isInZone.call(stub, x, y, zone.id))
                .toBe(referencePointInZone(zone, x, y));
        }
    });

    it('getZonesInRect matches the frozen JS over seeded rectangles', () => {
        const r = prng(2718);
        for (let i = 0; i < 300; i++) {
            const zones = Array.from({ length: 6 }, (_, k) => ({
                id: `z${k}`,
                bounds: { minX: pick(r), maxX: pick(r), minY: pick(r), maxY: pick(r) },
            }));
            const [minX, minY, maxX, maxY] = [pick(r), pick(r), pick(r), pick(r)];
            const live = MapZoneSystem.prototype.getZonesInRect.call({ zones }, minX, minY, maxX, maxY);
            const ref = zones.filter((z) => referenceOverlap(z, minX, minY, maxX, maxY));
            expect(live).toEqual(ref);
        }
    });
});

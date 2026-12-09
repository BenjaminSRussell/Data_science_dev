/**
 * Parity: MapEnvironmentSystem park tree and commercial decoration counts (playtest round 7).
 * addParkElements and addCommercialDecorations compute floor(span_x * span_y / 4 or 8) in Rust
 * (mapFeatureCount). The frozen JS and the live JS must place the same number of features at
 * the same cells for seeded zone bounds, including a zone where a placement is refused and
 * degenerate bounds (NaN spans).
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { MapEnvironmentSystem as RefMES } from './reference/MapEnvironmentSystem.js';
import { MapEnvironmentSystem as LiveMES } from '../../src/js/game/MapEnvironmentSystem.js';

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

// Minimal stand-in for the placement collaborators. refuseEvery rejects every Nth placement
// so the placed count differs from the requested count.
function makeStub(refuseEvery = 0) {
    const placed = [];
    let n = 0;
    return {
        placed,
        environmentElements: [],
        cellInZone: () => true,
        roadSystem: { isRoad: (x, y) => (x + y) % 7 === 0 },
        placeWithRetry(asset, accept) {
            n++;
            if (refuseEvery && n % refuseEvery === 0) return false;
            if (!accept(asset.x, asset.y)) return false;
            placed.push([asset.type, asset.x, asset.y]);
            return true;
        },
        recordPlacement(zone, kind, requested, count) {
            return { kind, requested, placed: count };
        },
    };
}

function zoneFrom(r) {
    const minX = Math.floor(r() * 10) - 3;
    const minY = Math.floor(r() * 10) - 3;
    return {
        id: `z${Math.floor(r() * 50)}`,
        bounds: { minX, maxX: minX + Math.floor(r() * 12), minY, maxY: minY + Math.floor(r() * 12) },
    };
}

describe('MapEnvironmentSystem feature counts parity', () => {
    afterEach(() => vi.restoreAllMocks());

    it('places the same park trees and decorations at the same cells across seeded zones', () => {
        const r = prng(2027);
        for (let i = 0; i < 200; i++) {
            const zone = zoneFrom(r);
            const seed = Math.floor(r() * 1e6);
            for (const [method, refuse] of [['addParkElements', 0], ['addCommercialDecorations', 3]]) {
                vi.spyOn(Math, 'random').mockImplementation(prng(seed));
                const refStub = makeStub(refuse);
                const refOut = RefMES.prototype[method].call(refStub, zone);
                vi.restoreAllMocks();

                vi.spyOn(Math, 'random').mockImplementation(prng(seed));
                const liveStub = makeStub(refuse);
                const liveOut = LiveMES.prototype[method].call(liveStub, zone);
                vi.restoreAllMocks();

                expect(liveOut).toEqual(refOut);
                expect(liveStub.placed).toEqual(refStub.placed);
            }
        }
    });

    it('uses one tree per four cells and one decoration per eight', () => {
        const zone = { id: 'z', bounds: { minX: 0, maxX: 4, minY: 0, maxY: 3 } }; // 5 x 4 = 20 cells
        vi.spyOn(Math, 'random').mockReturnValue(0.5);
        expect(LiveMES.prototype.addParkElements.call(makeStub(), zone).requested).toBe(5);
        expect(LiveMES.prototype.addCommercialDecorations.call(makeStub(), zone).requested).toBe(2);
    });

    it('matches the frozen JS on degenerate bounds', () => {
        const zones = [
            { id: 'nan', bounds: { minX: NaN, maxX: 3, minY: 0, maxY: 3 } },
            { id: 'inverted', bounds: { minX: 5, maxX: 2, minY: 4, maxY: 1 } },
        ];
        for (const zone of zones) {
            for (const method of ['addParkElements', 'addCommercialDecorations']) {
                vi.spyOn(Math, 'random').mockReturnValue(0.25);
                const refOut = RefMES.prototype[method].call(makeStub(), zone);
                const liveOut = LiveMES.prototype[method].call(makeStub(), zone);
                vi.restoreAllMocks();
                expect(liveOut.requested).toBe(refOut.requested);
            }
        }
    });
});

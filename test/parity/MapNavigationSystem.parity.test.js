/**
 * Parity: MapNavigationSystem. The A* search, heuristic, step cost and travel
 * time now come from Rust/WASM (mapNavAStar, mapNavHeuristic, mapNavStepCost,
 * mapNavTravelTime). The frozen JS (reference/MapNavigationSystem.js) and the
 * live module must return the same paths (compared with Object.is, so -0 counts)
 * and make the same grid/road callback calls in the same order, over seeded
 * road maps with fractional, negative, -0, NaN, Infinity and string coordinates.
 */
import { describe, it, expect } from 'vitest';
import { MapNavigationSystem } from '../../src/js/game/MapNavigationSystem.js';
import { MapNavigationSystem as RefNav } from './reference/MapNavigationSystem.js';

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

/** A seeded road map; `log` records every grid and road lookup in order. */
function world(r) {
    const size = 3 + Math.floor(r() * 12);
    const density = r() * 0.6;
    const roads = new Set();
    for (let x = 0; x < size; x++) {
        for (let y = 0; y < size; y++) if (r() < density) roads.add(`${x},${y}`);
    }
    // Some maps also accept fractional cells, so fractional starts can move
    const integerOnly = r() < 0.7;
    const make = (log) => ({
        grid: {
            isValidGridCoord: (x, y) => {
                log.push(`v${x},${y}`);
                return (!integerOnly || (Number.isInteger(x) && Number.isInteger(y))) &&
                    x >= 0 && y >= 0 && x < size && y < size;
            },
            gridToPixel: (x, y) => ({ x: x * 20, y: y * 20 })
        },
        roads: {
            isRoad: (x, y) => {
                log.push(`r${x},${y}`);
                return roads.has(`${x},${y}`);
            }
        }
    });
    return { size, make, roads };
}

function coord(r, size) {
    const u = r();
    if (u < 0.02) return NaN;
    if (u < 0.03) return Infinity;
    if (u < 0.05) return -0;
    if (u < 0.08) return Math.floor(r() * size) + 0.5;
    if (u < 0.11) return -1 - Math.floor(r() * 2);
    return Math.floor(r() * size);
}

const sameCoords = (a, b) =>
    a.length === b.length && a.every((p, i) => Object.is(p.x, b[i].x) && Object.is(p.y, b[i].y));

describe('MapNavigationSystem parity', () => {
    it('aStarPathfinding returns the same paths and makes the same lookups', () => {
        const r = prng(1943);
        let found = 0, empty = 0, offRoad = 0, negZero = 0, single = 0;
        for (let i = 0; i < 3000; i++) {
            const { size, make, roads } = world(r);
            const sx = coord(r, size), sy = coord(r, size), ex = coord(r, size), ey = coord(r, size);
            const refLog = [], liveLog = [];
            const a = make(refLog), b = make(liveLog);
            const want = new RefNav(a.grid, a.roads).aStarPathfinding(sx, sy, ex, ey);
            const got = new MapNavigationSystem(b.grid, b.roads).aStarPathfinding(sx, sy, ex, ey);
            if (!sameCoords(got, want)) {
                expect({ i, sx, sy, ex, ey, got }).toEqual({ i, sx, sy, ex, ey, got: want });
            }
            expect(liveLog).toEqual(refLog);
            if (want.length === 0) empty++;
            else found++;
            if (want.length === 1) single++;
            if (want.some(p => Object.is(p.x, -0) || Object.is(p.y, -0))) negZero++;
            if (want.some(p => !roads.has(`${p.x},${p.y}`))) offRoad++;
        }
        // Non-vacuity: the interesting branches were hit
        expect(found).toBeGreaterThan(500);
        expect(empty).toBeGreaterThan(300);
        expect(single).toBeGreaterThan(5);
        expect(offRoad).toBeGreaterThan(100);
        expect(negZero).toBeGreaterThan(5);
    });

    it('findPath caches the same way and non-number coordinates keep the JS path', () => {
        const r = prng(1942);
        const odd = ['1', '0', '', null, undefined, true, '2', 1n];
        for (let i = 0; i < 400; i++) {
            const { size, make } = world(r);
            const pick = () => (r() < 0.3 ? odd[Math.floor(r() * odd.length)] : Math.floor(r() * size));
            const args = [pick(), pick(), pick(), pick()];
            const refLog = [], liveLog = [];
            const a = make(refLog), b = make(liveLog);
            const refNav = new RefNav(a.grid, a.roads);
            const liveNav = new MapNavigationSystem(b.grid, b.roads);
            let want, got, wantErr = null, gotErr = null;
            try { want = [refNav.findPath(...args), refNav.findPath(...args)]; } catch (e) { wantErr = e.constructor; }
            try { got = [liveNav.findPath(...args), liveNav.findPath(...args)]; } catch (e) { gotErr = e.constructor; }
            expect(gotErr).toBe(wantErr);
            if (!wantErr) {
                expect(sameCoords(got[0], want[0]) && sameCoords(got[1], want[1])).toBe(true);
            }
            expect(liveLog).toEqual(refLog);
        }
    });

    it('heuristic, stepCost and calculateTravelTime match', () => {
        const r = prng(7);
        const grid = { isValidGridCoord: () => true };
        const roads = { isRoad: (x, y) => (x + y) % 2 === 0 };
        const refNav = new RefNav(grid, roads);
        const liveNav = new MapNavigationSystem(grid, roads);
        expect(MapNavigationSystem.OFF_ROAD_COST).toBe(RefNav.OFF_ROAD_COST);
        const vals = [0, -0, 1, -3, 2.5, NaN, Infinity, -Infinity, '4', '', null, undefined, '1e3', 'x', true, {}, [], [7]];
        const v = () => (r() < 0.3 ? vals[Math.floor(r() * vals.length)] : Math.floor(r() * 41) - 20 + (r() < 0.2 ? r() : 0));
        let speedClamped = 0, ceiled = 0;
        for (let i = 0; i < 3000; i++) {
            const h = [v(), v(), v(), v()];
            expect(Object.is(liveNav.heuristic(...h), refNav.heuristic(...h))).toBe(true);
            const x = Math.floor(r() * 10), y = Math.floor(r() * 10);
            expect(liveNav.stepCost(x, y)).toBe(refNav.stepCost(x, y));
            const len = Math.floor(r() * 30);
            const path = r() < 0.05 ? (r() < 0.5 ? null : { length: 3 }) : new Array(len).fill({ x: 0, y: 0 });
            const speed = r() < 0.5 ? v() : r() * 5;
            const want = refNav.calculateTravelTime(path, speed);
            expect(Object.is(liveNav.calculateTravelTime(path, speed), want)).toBe(true);
            if (!(Number(speed) > 0)) speedClamped++;
            else if (len > 0 && want !== len) ceiled++;
        }
        expect(liveNav.calculateTravelTime(new Array(4))).toBe(refNav.calculateTravelTime(new Array(4)));
        expect(speedClamped).toBeGreaterThan(100);
        expect(ceiled).toBeGreaterThan(100);
    });
});

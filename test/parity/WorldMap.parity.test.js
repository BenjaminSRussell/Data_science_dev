/**
 * Parity: WorldMap access gates, fallback trip cost, vehicle buy/sell rules and merged-pin
 * file ids now come from Rust/WASM (world_map.rs). The frozen reference class
 * (reference/WorldMap.js) and the live class must agree on seeded worlds: random money,
 * reputation and stats (NaN, strings, null, negatives, objects), random merged pins with
 * random vehicle and unlock gates, and random buy/sell/switch sequences.
 */
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { WorldMap } from '../../src/js/game/WorldMap.js';
import { WorldMap as RefWorldMap } from './reference/WorldMap.js';
import { MapManager } from '../../src/js/game/MapManager.js';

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

const oneOf = (r, list) => list[Math.floor(r() * list.length)];

// Raw values a save, an event or a merged pin could carry.
const rawNumber = (r, scale) => oneOf(r, [
    () => Math.floor(r() * scale),
    () => Math.floor(r() * scale),
    () => Math.floor(r() * scale),
    () => -Math.floor(r() * scale),
    () => r() * scale,
    () => 0, () => -0, () => NaN, () => undefined, () => null, () => Infinity, () => -Infinity,
    () => String(Math.floor(r() * scale)), () => 'lots', () => '', () => true, () => false,
    // valueOf returns a value fixed at creation: drawing from r() inside it would give the
    // live and reference classes different numbers for the same object
    () => { const v = Math.floor(r() * scale); return { valueOf: () => v }; },
    () => [Math.floor(r() * scale)], () => [],
])();

const VEHICLE_IDS = ['walking', 'bus_pass', 'used_car', 'sedan', 'sports_car', 'luxury_car', 'hovercraft'];
const REQUIRES = ['bus', 'car', 'luxury_car', false, null, undefined, 'boat', 'Car', 1, true, ''];
const STATS = ['charisma', 'analytics', 'coding', 'grit'];

function makeGameState(r) {
    const statValues = {};
    for (const s of STATS) statValues[s] = rawNumber(r, 60);
    return {
        money: rawNumber(r, 200000),
        reputation: rawNumber(r, 6000),
        characterStats: r() < 0.1 ? undefined : {
            stats: statValues,
            getStat: (name) => statValues[name],
        },
    };
}

function makeRequirement(r) {
    const roll = r();
    if (roll < 0.2) return null;
    if (roll < 0.25) return oneOf(r, [0, '', false, undefined]);
    const req = {};
    if (r() < 0.6) {
        req.stat = oneOf(r, [...STATS, '', 'missing']);
        req.value = rawNumber(r, 60);
    }
    if (r() < 0.5) req.reputation = rawNumber(r, 6000);
    if (r() < 0.5) req.money = rawNumber(r, 200000);
    return req;
}

function makePin(r, i) {
    const id = oneOf(r, [`pin_${i}`, `Pin${i}`, `pin-${i}`, `café_${i}`, `p${i}_`, `pin\n${i}`]);
    return {
        id,
        x: oneOf(r, [Math.floor(r() * 30), NaN, undefined, '4']),
        position: r() < 0.5 ? { x: Math.floor(r() * 30), y: Math.floor(r() * 30) } : undefined,
        y: Math.floor(r() * 30),
        travelTime: oneOf(r, [Math.floor(r() * 6), r() * 5, -2, NaN, 0, undefined]),
        requiresVehicle: oneOf(r, REQUIRES),
        unlockRequirement: makeRequirement(r),
    };
}

function buildPair(r, pins) {
    const gs = makeGameState(r);
    const live = new WorldMap(gs);
    const ref = new RefWorldMap(gs);
    const vehicle = oneOf(r, VEHICLE_IDS);
    for (const wm of [live, ref]) {
        wm.currentVehicle = vehicle;
        wm.ownedVehicles.add(vehicle);
        for (const pin of pins) wm.mergeLocation(pin);
    }
    const loc = oneOf(r, ['home', 'office', 'bank', 'downtown', 'mall', ...pins.map((p) => p.id)]);
    live.currentLocation = loc;
    ref.currentLocation = loc;
    return { gs, live, ref };
}

// A deterministic stand-in for the road network: some trips have a road route, others fall
// back to the authored travel time, so both _planTrip branches are exercised.
const stubManager = {
    planTravel(start, end, speed) {
        if ((start.x + end.x + start.y) % 3 === 0) return { path: [], slots: 0, visuals: [] };
        const tiles = Math.abs(start.x - end.x) + Math.abs(start.y - end.y);
        return { path: [start, end], slots: Math.ceil(tiles / (6 * speed)) || 1, visuals: ['v'] };
    },
};

describe('WorldMap parity (Rust/WASM gates and vehicle rules)', () => {
    let spy;
    beforeAll(() => { spy = vi.spyOn(MapManager, 'shared').mockReturnValue(stubManager); });
    afterAll(() => spy.mockRestore());

    it('accessible locations, canTravelTo and travel slots match over seeded worlds', () => {
        const r = prng(20261213);
        const hits = { excluded: 0, included: 0, gatedIncluded: 0, stringStat: 0, objectReq: 0, fallbackSlots: 0, routeSlots: 0 };
        for (let i = 0; i < 3000; i++) {
            const pins = Array.from({ length: 1 + Math.floor(r() * 4) }, (_, k) => makePin(r, `${i}_${k}`));
            const { gs, live, ref } = buildPair(r, pins);

            expect(live.getLocations()).toEqual(ref.getLocations());
            const liveIds = live.getAccessibleLocations().map((l) => l.id);
            const refIds = ref.getAccessibleLocations().map((l) => l.id);
            expect(liveIds).toEqual(refIds);

            for (const loc of ref.getLocations()) {
                const id = loc.id;
                expect(live.canTravelTo(id)).toEqual(ref.canTravelTo(id));
                expect(Object.is(live.getTravelSlots(id), ref.getTravelSlots(id))).toBe(true);
                if (refIds.includes(id)) {
                    hits.included++;
                    if (loc.unlockRequirement) hits.gatedIncluded++;
                } else hits.excluded++;
                const req = loc.unlockRequirement;
                if (req?.stat && typeof req.value === 'string' && typeof gs.characterStats?.getStat(req.stat) === 'string') hits.stringStat++;
                if (req && [req.value, req.money, req.reputation].some((v) => v && typeof v === 'object')) hits.objectReq++;
                if (id !== ref.currentLocation) {
                    const from = ref.getLocation(ref.currentLocation)?.position;
                    if (from && (from.x + loc.position.x + from.y) % 3 === 0) hits.fallbackSlots++;
                    else hits.routeSlots++;
                }
            }

            // State changes after the first query must invalidate both caches the same way
            gs.money = rawNumber(r, 200000);
            gs.reputation = rawNumber(r, 6000);
            expect(live.getAccessibleLocations().map((l) => l.id)).toEqual(ref.getAccessibleLocations().map((l) => l.id));
        }
        expect(hits.excluded).toBeGreaterThan(5000);
        expect(hits.included).toBeGreaterThan(5000);
        expect(hits.gatedIncluded).toBeGreaterThan(500);
        expect(hits.stringStat).toBeGreaterThan(20);
        expect(hits.objectReq).toBeGreaterThan(100);
        expect(hits.fallbackSlots).toBeGreaterThan(1000);
        expect(hits.routeSlots).toBeGreaterThan(1000);
    });

    it('travelTo matches, including routes and the fallback cost', () => {
        const r = prng(777);
        let moved = 0;
        for (let i = 0; i < 1500; i++) {
            const pins = [makePin(r, i)];
            const { live, ref } = buildPair(r, pins);
            const target = oneOf(r, ['home', 'office', 'bank', 'stock_exchange', 'tech_hub', 'luxury_district', pins[0].id, 'nowhere']);
            const a = live.travelTo(target);
            const b = ref.travelTo(target);
            expect(a).toEqual(b);
            if (b.success && !b.alreadyHere) {
                moved++;
                expect(Object.is(a.timeCost, b.timeCost)).toBe(true);
            }
            expect(live.toJSON()).toEqual(ref.toJSON());
        }
        expect(moved).toBeGreaterThan(300);
    });

    it('buy, sell and switch sequences match', () => {
        const r = prng(4242);
        const hits = { switched: 0, kept: 0, sold: 0, refused: 0 };
        for (let i = 0; i < 2000; i++) {
            const money = oneOf(r, [0, 60, 6000, 30000, 100000, 1e6, NaN, -5]);
            const licensed = r() < 0.7;
            const mk = () => ({
                money,
                reputation: Math.floor(r() * 100),
                legalSystem: r() < 0.9 ? { hasLicense: () => licensed } : undefined,
            });
            const seed = Math.floor(r() * 1e9);
            const gsLive = mk();
            const gsRef = { ...gsLive };
            const live = new WorldMap(gsLive);
            const ref = new RefWorldMap(gsRef);
            const ops = prng(seed);
            for (let k = 0; k < 8; k++) {
                const op = oneOf(ops, ['buy', 'buy', 'sell', 'switch']);
                const id = oneOf(ops, VEHICLE_IDS);
                const a = live[`${op}Vehicle`](id);
                const b = ref[`${op}Vehicle`](id);
                expect(a).toEqual(b);
                if (op === 'buy' && b.success) b.switched ? hits.switched++ : hits.kept++;
                if (op === 'sell' && b.success) hits.sold++;
                if (!b.success) hits.refused++;
                expect(Object.is(gsLive.money, gsRef.money)).toBe(true);
                expect(Object.is(gsLive.reputation, gsRef.reputation)).toBe(true);
                expect(live.toJSON()).toEqual(ref.toJSON());
            }
        }
        expect(hits.switched).toBeGreaterThan(100);
        expect(hits.kept).toBeGreaterThan(20);
        expect(hits.sold).toBeGreaterThan(100);
        expect(hits.refused).toBeGreaterThan(1000);
    });
});

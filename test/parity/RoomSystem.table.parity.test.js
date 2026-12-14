/**
 * Data-tier parity: the rooms that RoomSystem.initializeRooms adds now come from
 * Rust (crates/ds-core/src/tables/rooms.rs). The frozen reference is the original
 * class with its inline literals; every instance must hold the same Map (same
 * keys in the same order, rooms equal by tableDiffs), and each instance must
 * still get its own fresh room objects.
 */
import { describe, it, expect } from 'vitest';
import { tableDiffs, countLeaves } from './tableParity.js';
import { RoomSystem } from '../../src/js/game/locations/RoomSystem.js';
import { RoomSystem as ReferenceRoomSystem } from './reference/RoomSystem.js';

const LOCATIONS = ['home', 'coffee_shop', 'office', 'university', 'bank', 'park', '', undefined];

describe('RoomSystem.js table parity', () => {
    it('rooms Map matches the original literals', () => {
        const live = new RoomSystem({});
        const reference = new ReferenceRoomSystem({});
        expect([...live.rooms.keys()]).toEqual([...reference.rooms.keys()]);
        expect(tableDiffs([...live.rooms.values()], [...reference.rooms.values()])).toEqual([]);
    });

    it('is not vacuous', () => {
        const reference = [...new ReferenceRoomSystem({}).rooms.values()];
        const live = [...new RoomSystem({}).rooms.values()];
        expect(countLeaves(reference)).toBeGreaterThanOrEqual(180);
        expect(countLeaves(live)).toBeGreaterThanOrEqual(180);
        expect(live.length).toBe(12);
    });

    it('each instance owns fresh room objects, as before', () => {
        const a = new RoomSystem({});
        const b = new RoomSystem({});
        const ra = new ReferenceRoomSystem({});
        const rb = new ReferenceRoomSystem({});
        for (const id of ra.rooms.keys()) {
            expect(a.getRoom(id) === b.getRoom(id)).toBe(ra.getRoom(id) === rb.getRoom(id));
            expect(a.getRoom(id).features === b.getRoom(id).features)
                .toBe(ra.getRoom(id).features === rb.getRoom(id).features);
        }
    });

    it('lookups answer the same', () => {
        const live = new RoomSystem({});
        const reference = new ReferenceRoomSystem({});
        for (const loc of LOCATIONS) {
            expect(tableDiffs(live.getLocationRooms(loc), reference.getLocationRooms(loc))).toEqual([]);
        }
        for (const id of [...reference.rooms.keys(), 'nope', 'constructor', '__proto__', undefined]) {
            expect(tableDiffs(live.getRoom(id), reference.getRoom(id))).toEqual([]);
            expect(tableDiffs(live.enterRoom(id), reference.enterRoom(id))).toEqual([]);
        }
    });
});

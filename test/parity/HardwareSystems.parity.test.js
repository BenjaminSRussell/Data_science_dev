/**
 * Parity: HardwareManager.getTotalStats. The frozen reference is the original
 * JS; the live module sums the equipped parts in Rust (hardwareTotals). Random
 * loadouts (including unknown part ids and a few missing categories) must give
 * identical totals, field for field.
 */
import { describe, it, expect } from 'vitest';
import * as Ref from './reference/HardwareSystems.js';
import * as Live from '../../src/js/game/HardwareSystems.js';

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

const TYPES = Object.values(Live.HARDWARE_TYPES);

function loadout(seed) {
    const r = prng(seed * 6121);
    const equipped = {};
    for (const type of TYPES) {
        const roll = r();
        if (roll < 0.05) continue; // category missing from the save
        const parts = Live.HARDWARE_PARTS[type];
        if (roll < 0.1) {
            equipped[type] = 'unknown_part';
        } else {
            equipped[type] = parts[Math.floor(r() * parts.length)].id;
        }
    }
    return equipped;
}

describe('HardwareManager.getTotalStats parity', () => {
    it('matches the original JS across 400 random loadouts', () => {
        for (let seed = 1; seed <= 400; seed++) {
            const equipped = loadout(seed);
            const ref = new Ref.HardwareManager({ rankIndex: 10, money: 0 });
            const live = new Live.HardwareManager({ rankIndex: 10, money: 0 });
            ref.equippedParts = { ...equipped };
            live.equippedParts = { ...equipped };
            expect(live.getTotalStats(), `seed ${seed}`).toStrictEqual(ref.getTotalStats());
            expect(live.getProductivityMultiplier(), `seed ${seed}`).toBe(ref.getProductivityMultiplier());
        }
    });

    it('matches the stock rig and a known overheating rig', () => {
        const stock = new Ref.HardwareManager({ rankIndex: 0, money: 0 });
        const liveStock = new Live.HardwareManager({ rankIndex: 0, money: 0 });
        expect(liveStock.getTotalStats()).toStrictEqual(stock.getTotalStats());

        const hot = { cpu: 'cpu_i9', gpu: 'gpu_pod', cooling: 'stock_cooler', case: 'beige_box', monitor: 'crt_monitor', ram: 'ram_1tb', storage: 'ssd_optane' };
        const ref = new Ref.HardwareManager({ rankIndex: 10, money: 0 });
        const live = new Live.HardwareManager({ rankIndex: 10, money: 0 });
        ref.equippedParts = { ...hot };
        live.equippedParts = { ...hot };
        const t = live.getTotalStats();
        expect(t.overheating).toBe(true);
        expect(t).toStrictEqual(ref.getTotalStats());
    });
});

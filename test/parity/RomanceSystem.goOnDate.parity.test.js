/**
 * Parity: RomanceSystem.goOnDate affordability and energy gate. The frozen
 * reference is the original JS; the live method runs the money and energy
 * checks in Rust (romanceDateGate). Money and energy include missing, string,
 * NaN, and boundary values, and energy that is not a number skips the energy
 * check. Results and the money and energy left behind must match exactly.
 */
import { describe, it, expect } from 'vitest';
import { RomanceSystem as RefSystem } from './reference/RomanceSystem.js';
import { RomanceSystem as LiveSystem } from '../../src/js/game/RomanceSystem.js';

const TYPES = ['coffee', 'dinner', 'fancy_dinner', 'vacation', 'bogus'];
const MONEYS = [undefined, null, NaN, -5, 0, 19, 20, 99, 100, 499, 500, 2000, '500', 'x', Infinity];
const ENERGIES = [undefined, null, NaN, 0, 9, 10, 15, 39, 40, '50', 'x', Infinity];

function build(System, money, energy) {
    const gameState = {
        money,
        timeManager: energy === undefined ? undefined : {
            energy,
            useEnergy(n) { this.energy = this.energy - n; },
            advanceTime() {}
        },
        npcManager: undefined
    };
    const sys = new System(gameState);
    sys.partnerId = 'partner';
    sys.relationshipStatus = 'dating';
    return sys;
}

describe('RomanceSystem.goOnDate gate parity', () => {
    it('matches the original JS for every fixed money, energy and date type', () => {
        for (const type of TYPES) {
            for (const money of MONEYS) {
                for (const energy of ENERGIES) {
                    const ref = build(RefSystem, money, energy);
                    const live = build(LiveSystem, money, energy);
                    expect(live.goOnDate(type)).toStrictEqual(ref.goOnDate(type));
                    expect(live.gameState.money).toStrictEqual(ref.gameState.money);
                    expect(live.gameState.timeManager?.energy).toStrictEqual(ref.gameState.timeManager?.energy);
                }
            }
        }
    });
});

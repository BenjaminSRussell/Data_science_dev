/**
 * Regression (playtest): a vehicle's purchase reputation was paid on every buy, so
 * buy, sell, rebuy farmed reputation at half the price. Reputation is now earned once
 * per vehicle, and it survives a save/load round trip.
 */
import { describe, it, expect } from 'vitest';
import { WorldMap } from '../../src/js/game/WorldMap.js';

function makeMap(money = 100000) {
    const gameState = { money, reputation: 0, legalSystem: { hasLicense: () => true } };
    return { gameState, map: new WorldMap(gameState) };
}

describe('WorldMap vehicle reputation', () => {
    it('pays a vehicle reputation once, not again after selling and rebuying', () => {
        const { gameState, map } = makeMap();

        const first = map.buyVehicle('used_car');
        expect(first.success).toBe(true);
        expect(gameState.reputation).toBe(5);

        expect(map.sellVehicle('used_car').success).toBe(true);
        const rebuy = map.buyVehicle('used_car');
        expect(rebuy.success).toBe(true);
        expect(rebuy.reputationGained).toBe(0);
        expect(gameState.reputation).toBe(5);
    });

    it('still reports the reputation of a first purchase', () => {
        const { gameState, map } = makeMap();
        const result = map.buyVehicle('used_car');
        expect(result.reputationGained).toBe(5);
        expect(gameState.reputation).toBe(5);
    });

    it('keeps the paid record through save and load, so a reload does not re-pay', () => {
        const { gameState, map } = makeMap();
        map.buyVehicle('used_car');
        map.sellVehicle('used_car');
        const saved = JSON.parse(JSON.stringify(map.toJSON()));

        const reloaded = new WorldMap(gameState);
        reloaded.fromJSON(saved);
        const rebuy = reloaded.buyVehicle('used_car');
        expect(rebuy.success).toBe(true);
        expect(rebuy.reputationGained).toBe(0);
    });

    it('treats an older save that owns a vehicle as already paid for it', () => {
        const { gameState, map } = makeMap();
        const legacy = { ownedVehicles: ['walking', 'used_car'], currentVehicle: 'used_car' };
        map.fromJSON(legacy);
        expect(map.ownedVehicles.has('used_car')).toBe(true);
        map.sellVehicle('used_car');
        expect(map.buyVehicle('used_car').reputationGained).toBe(0);
        expect(gameState.reputation).toBe(0);
    });
});

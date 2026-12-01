import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MapProgressionSystem } from '../../src/js/game/MapProgressionSystem.js';

function makeGameState(overrides = {}) {
    return {
        timeManager: { totalDays: 0 },
        reputation: 0,
        money: 0,
        worldMap: null,
        npcManager: null,
        ...overrides
    };
}

describe('MapProgressionSystem', () => {
    let gameState;
    let mapProgressionSystem;

    beforeEach(() => {
        gameState = makeGameState();
        mapProgressionSystem = new MapProgressionSystem(gameState);
    });

    describe('checkMapUnlocks', () => {
        it('should return {unlocked: false} when there is no gameState', () => {
            const system = new MapProgressionSystem(null);
            expect(system.checkMapUnlocks()).toEqual({ unlocked: false });
        });

        it('should unlock mid_game when days >= 30 and reputation >= 500', () => {
            gameState.timeManager.totalDays = 30;
            gameState.reputation = 500;
            const result = mapProgressionSystem.checkMapUnlocks();
            expect(result.unlocked).toBe(true);
            expect(result.map).toBe('mid_game');
            expect(mapProgressionSystem.unlockedMaps).toContain('mid_game');
        });

        it('should not unlock mid_game when days < 30', () => {
            gameState.timeManager.totalDays = 29;
            gameState.reputation = 500;
            expect(mapProgressionSystem.checkMapUnlocks()).toEqual({ unlocked: false });
        });

        it('should not unlock mid_game when reputation < 500', () => {
            gameState.timeManager.totalDays = 30;
            gameState.reputation = 499;
            expect(mapProgressionSystem.checkMapUnlocks()).toEqual({ unlocked: false });
        });

        it('should unlock end_game when days >= 90, reputation >= 2000, and money >= 100000', () => {
            mapProgressionSystem.unlockMap('mid_game');
            gameState.timeManager.totalDays = 90;
            gameState.reputation = 2000;
            gameState.money = 100000;
            const result = mapProgressionSystem.checkMapUnlocks();
            expect(result.unlocked).toBe(true);
            expect(result.map).toBe('end_game');
        });

        it('should not unlock end_game when days < 90', () => {
            mapProgressionSystem.unlockMap('mid_game');
            gameState.timeManager.totalDays = 89;
            gameState.reputation = 2000;
            gameState.money = 100000;
            expect(mapProgressionSystem.checkMapUnlocks()).toEqual({ unlocked: false });
        });

        it('should not unlock end_game when reputation < 2000', () => {
            mapProgressionSystem.unlockMap('mid_game');
            gameState.timeManager.totalDays = 90;
            gameState.reputation = 1999;
            gameState.money = 100000;
            expect(mapProgressionSystem.checkMapUnlocks()).toEqual({ unlocked: false });
        });

        it('should not unlock end_game when money < 100000', () => {
            mapProgressionSystem.unlockMap('mid_game');
            gameState.timeManager.totalDays = 90;
            gameState.reputation = 2000;
            gameState.money = 99999;
            expect(mapProgressionSystem.checkMapUnlocks()).toEqual({ unlocked: false });
        });

        it('should not re-unlock an already-unlocked map', () => {
            mapProgressionSystem.unlockMap('mid_game');
            gameState.timeManager.totalDays = 30;
            gameState.reputation = 500;
            expect(mapProgressionSystem.checkMapUnlocks()).toEqual({ unlocked: false });
        });
    });

    describe('switchMap', () => {
        it('should fail with "Map not unlocked yet." for a locked map', () => {
            expect(mapProgressionSystem.switchMap('mid_game')).toEqual({
                success: false,
                message: 'Map not unlocked yet.'
            });
        });

        it('should fail with "Map not found." for an unlocked but nonexistent map', () => {
            mapProgressionSystem.unlockMap('nonexistent_map');
            expect(mapProgressionSystem.switchMap('nonexistent_map')).toEqual({
                success: false,
                message: 'Map not found.'
            });
        });

        it('should switch maps without a world map', () => {
            mapProgressionSystem.unlockMap('mid_game');
            const result = mapProgressionSystem.switchMap('mid_game');
            expect(result.success).toBe(true);
            expect(mapProgressionSystem.currentMap).toBe('mid_game');
        });

        it('should call updateWorldMapLocations when a world map is present', () => {
            const spy = vi.spyOn(mapProgressionSystem, 'updateWorldMapLocations');
            gameState.worldMap = { locations: [] };
            mapProgressionSystem.unlockMap('mid_game');
            const result = mapProgressionSystem.switchMap('mid_game');
            expect(spy).toHaveBeenCalledTimes(1);
            expect(result.success).toBe(true);
        });
    });

    describe('updateWorldMapLocations', () => {
        it('should merge every location of the map into a plain world map', () => {
            const worldMap = { locations: [] };
            gameState.worldMap = worldMap;
            const merged = mapProgressionSystem.updateWorldMapLocations(mapProgressionSystem.mapData.mid_game);
            expect(merged).toBe(true);
            expect(worldMap.locations.map(l => l.id)).toEqual(
                mapProgressionSystem.mapData.mid_game.locations.map(l => l.id)
            );
        });

        it('should return false when there is no world map', () => {
            expect(mapProgressionSystem.updateWorldMapLocations(mapProgressionSystem.mapData.mid_game)).toBe(false);
        });
    });

    describe('getNPCsThatFollow', () => {
        it('should return [] when npcManager is missing', () => {
            expect(mapProgressionSystem.getNPCsThatFollow()).toEqual([]);
        });

        function withNPCs(npcs, relationships) {
            gameState.npcManager = {
                getMetNPCs: () => npcs,
                getRelationship: (id) => relationships[id]
            };
        }

        it('should only include NPCs with relationship > 70', () => {
            const high = { id: 'high', type: 'friend' };
            const low = { id: 'low', type: 'friend' };
            withNPCs([high, low], { high: 71, low: 69 });
            const result = mapProgressionSystem.getNPCsThatFollow();
            expect(result).toEqual([{ npc: high, relationship: 71, willFollow: false }]);
        });

        it('should set willFollow to true when relationship > 85', () => {
            withNPCs([{ id: 'close', type: 'friend' }], { close: 86 });
            const [entry] = mapProgressionSystem.getNPCsThatFollow();
            expect(entry.willFollow).toBe(true);
        });

        it('should set willFollow to true for romance NPCs with relationship > 70', () => {
            withNPCs([{ id: 'date', type: 'romance' }], { date: 71 });
            const [entry] = mapProgressionSystem.getNPCsThatFollow();
            expect(entry.willFollow).toBe(true);
        });
    });

    describe('getCurrentMap and getUnlockedMaps', () => {
        it('should start on the early game map with only that map unlocked', () => {
            expect(mapProgressionSystem.getCurrentMap().id).toBe('early_game');
            expect(mapProgressionSystem.getUnlockedMaps().map(m => m.id)).toEqual(['early_game']);
        });

        it('should list unlocked maps in unlock order', () => {
            mapProgressionSystem.unlockMap('mid_game');
            expect(mapProgressionSystem.getUnlockedMaps().map(m => m.id)).toEqual(['early_game', 'mid_game']);
        });
    });

    describe('toJSON and fromJSON', () => {
        it('should round-trip progress', () => {
            mapProgressionSystem.unlockMap('mid_game');
            mapProgressionSystem.switchMap('mid_game');
            const saved = mapProgressionSystem.toJSON();

            const restored = new MapProgressionSystem(makeGameState());
            restored.fromJSON(saved);
            expect(restored.toJSON()).toEqual(saved);
            expect(restored.currentMap).toBe('mid_game');
        });

        it('should fall back to early_game for an unknown saved map', () => {
            mapProgressionSystem.fromJSON({ currentMap: 'bogus', unlockedMaps: ['bogus'] });
            expect(mapProgressionSystem.currentMap).toBe('early_game');
            expect(mapProgressionSystem.unlockedMaps).toEqual(['early_game']);
        });

        it('should be safe with fromJSON(null)', () => {
            mapProgressionSystem.fromJSON(null);
            expect(mapProgressionSystem).toBeInstanceOf(MapProgressionSystem);
            expect(mapProgressionSystem.currentMap).toBe('early_game');
        });

        it('should default with fromJSON({})', () => {
            mapProgressionSystem.fromJSON({});
            expect(mapProgressionSystem.unlockedMaps).toEqual(['early_game']);
        });
    });
});

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { LocationTester } from '../../src/js/dev/LocationTester.js';
import { LOCATIONS } from '../../src/js/game/WorldMap.js';

const makeGame = () => ({
    gameState: {
        worldMap: {
            getLocations: vi.fn(() => null),
            setCurrentLocation: vi.fn()
        }
    },
    environmentManager: {
        updateLocation: vi.fn(() => ({}))
    },
    screenManager: {
        showScreen: vi.fn()
    }
});

describe('LocationTester', () => {
    let game;
    let locationTester;

    beforeEach(() => {
        game = makeGame();
        locationTester = new LocationTester(game);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe('getAllLocations', () => {
        it('should return the WorldMap roster when the world map has no locations', () => {
            const result = locationTester.getAllLocations();
            expect(result).toEqual(LOCATIONS);
        });

        it('should dedup world map locations that are also in the roster', () => {
            const rosterIds = LOCATIONS.map(loc => loc.id);
            game.gameState.worldMap.getLocations.mockReturnValue([
                { id: rosterIds[0] },
                { id: 'custom_location' },
                { id: rosterIds[0] }
            ]);

            const ids = locationTester.getAllLocations().map(loc => loc.id);

            expect(ids).toEqual([rosterIds[0], 'custom_location', ...rosterIds.slice(1)]);
            expect(new Set(ids).size).toBe(ids.length);
        });

        it('should still return the roster when worldMap.getLocations throws', () => {
            vi.spyOn(console, 'warn').mockImplementation(() => {});
            game.gameState.worldMap.getLocations.mockImplementation(() => {
                throw new Error('Simulated error');
            });
            expect(locationTester.getAllLocations()).toEqual(LOCATIONS);
        });
    });

    describe('testLocation', () => {
        it('should return an error if location ID is required', async () => {
            const result = await locationTester.testLocation('');
            expect(result.success).toBe(false);
            expect(result.errors).toEqual(['Location ID is required']);
        });

        it('should navigate to the location and report success', async () => {
            const result = await locationTester.testLocation('home_office');
            expect(game.gameState.worldMap.setCurrentLocation).toHaveBeenCalledWith('home_office');
            expect(result.success).toBe(true);
            expect(result.errors).toEqual([]);
        });

        it('should record an error when setCurrentLocation throws', async () => {
            game.gameState.worldMap.setCurrentLocation.mockImplementation(() => {
                throw new Error('Simulated error');
            });
            const result = await locationTester.testLocation('home_office');
            expect(result.success).toBe(false);
            expect(result.errors).toEqual(['Error setting location: Simulated error']);
        });
    });

    describe('navigateToLocation', () => {
        it('should set the location, refresh the environment and show the map screen', () => {
            const result = locationTester.navigateToLocation('home_office');
            expect(game.gameState.worldMap.setCurrentLocation).toHaveBeenCalledWith('home_office');
            expect(game.environmentManager.updateLocation).toHaveBeenCalled();
            expect(game.screenManager.showScreen).toHaveBeenCalledWith('screen-map');
            expect(result).toEqual({ success: true, message: 'Navigated to home_office' });
        });

        it('should return success:false with error if setCurrentLocation throws', () => {
            game.gameState.worldMap.setCurrentLocation.mockImplementation(() => {
                throw new Error('Simulated error');
            });
            const result = locationTester.navigateToLocation('home_office');
            expect(result).toEqual({ success: false, error: 'Simulated error' });
        });
    });
});

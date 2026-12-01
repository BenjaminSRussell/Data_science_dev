import { describe, it, expect, beforeEach } from 'vitest';
import { LocationDetailSystem } from '../../src/js/game/locations/LocationDetailSystem.js';

describe('LocationDetailSystem', () => {
    let locationDetailSystem;

    beforeEach(() => {
        // The system builds its own location catalogue; it does not read from gameState.
        locationDetailSystem = new LocationDetailSystem({});
    });

    it('should return correct details for a valid location', () => {
        const details = locationDetailSystem.getLocationDetails('home');
        expect(details).toHaveProperty('name', 'Your Apartment');
        expect(details.features).toBeInstanceOf(Array);
        expect(details.features).toHaveLength(15);
    });

    it('should return null for a non-existent location', () => {
        const details = locationDetailSystem.getLocationDetails('nonexistent_place');
        expect(details).toBeNull();
    });

    it('should return an empty array for non-existent location features', () => {
        const features = locationDetailSystem.getLocationFeatures('nonexistent_place');
        expect(features).toEqual([]);
    });

    it('should interact with a valid feature in a valid location', () => {
        const interaction = locationDetailSystem.interactWithFeature('home', 'bed');
        expect(interaction).toHaveProperty('feature');
        expect(interaction.feature).toHaveProperty('id', 'bed');
        expect(interaction).toHaveProperty('action', 'rest');
        expect(interaction).toHaveProperty('result');
    });

    it('should return null for interacting with a non-existent location', () => {
        const interaction = locationDetailSystem.interactWithFeature('nonexistent_place', 'bed');
        expect(interaction).toBeNull();
    });

    it('should return null for interacting with a non-existent feature', () => {
        const interaction = locationDetailSystem.interactWithFeature('home', 'nonexistent_feature');
        expect(interaction).toBeNull();
    });
});

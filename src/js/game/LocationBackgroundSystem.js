/**
 * LocationBackgroundSystem.js
 * Dynamic backgrounds that change based on location and time
 * The selection rules (type categories, housing and office variants, and the
 * variant precedence per location) run in Rust
 * (crates/ds-core/src/location_background.rs); the gradient table and the
 * JS property lookups stay here.
 */

import { dayPhaseForSlot } from './TimeManager.js';
import {
    locationBackgroundPlan, locationTypeCategory, locationHomeVariant, locationOfficeVariant
} from '../wasm/core.js';

import { isAssetMissing } from '../assets/MissingAssetBlocklist.js';

export class LocationBackgroundSystem {
    constructor(gameState) {
        this.gameState = gameState;
        this.backgrounds = this.initializeBackgrounds();
    }

    /**
     * Initialize location backgrounds
     */
    initializeBackgrounds() {
        return {
            home: {
                apartment: 'linear-gradient(135deg, #2d3436 0%, #1a1a2e 100%)',
                condo: 'linear-gradient(135deg, #3c4153 0%, #2a2d3a 100%)',
                house: 'linear-gradient(135deg, #4a5568 0%, #2d3748 100%)',
                mansion: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
            },
            coffee_shop: {
                morning: 'linear-gradient(135deg, #ffd93d 0%, #c8a415 100%)',
                afternoon: 'linear-gradient(135deg, #feca57 0%, #ff9f43 100%)',
                evening: 'linear-gradient(135deg, #a855f7 0%, #7c3aed 100%)',
                night: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)'
            },
            office: {
                small: 'linear-gradient(135deg, #1a1a3e 0%, #2d1b4e 100%)',
                medium: 'linear-gradient(135deg, #2d3748 0%, #1a202c 100%)',
                large: 'linear-gradient(135deg, #2d3748 0%, #4a5568 100%)',
                executive: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
            },
            library: {
                default: 'linear-gradient(135deg, #8b5a2b 0%, #3c2a14 100%)'
            },
            gym: {
                default: 'linear-gradient(135deg, #ff6b9d 0%, #c44569 100%)'
            },
            downtown: {
                day: 'linear-gradient(135deg, #64748b 0%, #475569 100%)',
                night: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
                rain: 'linear-gradient(135deg, #475569 0%, #334155 100%)'
            },
            tech_hub: {
                default: 'linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)',
                night: 'linear-gradient(135deg, #1e3a8a 0%, #1e40af 100%)'
            },
            luxury_district: {
                default: 'linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)',
                evening: 'linear-gradient(135deg, #a78bfa 0%, #8b5cf6 100%)'
            },
            // Type-level palettes so every WorldMap location type has one (#2007)
            shop: {
                default: 'linear-gradient(135deg, #f6ad55 0%, #c05621 100%)',
                night: 'linear-gradient(135deg, #7b341e 0%, #3c1a0e 100%)'
            },
            finance: {
                default: 'linear-gradient(135deg, #2f855a 0%, #1c4532 100%)',
                night: 'linear-gradient(135deg, #1c4532 0%, #0f2419 100%)'
            },
            government: {
                default: 'linear-gradient(135deg, #a0aec0 0%, #4a5568 100%)'
            },
            shopping: {
                default: 'linear-gradient(135deg, #ed64a6 0%, #97266d 100%)',
                night: 'linear-gradient(135deg, #702459 0%, #3b1230 100%)'
            },
            investment: {
                default: 'linear-gradient(135deg, #d69e2e 0%, #744210 100%)'
            }
        };
    }

    /**
     * Get background for location
     */
    getBackground(locationId) {
        const location = this.gameState.worldMap?.getLocation(locationId);
        if (!location) return this.getDefaultBackground();

        const timeOfDay = this.getTimeOfDay();
        const playerState = this.getPlayerState();

        // Get base background category
        let backgroundCategory = this.backgrounds[locationId];
        if (!backgroundCategory) {
            // Try to find by location type
            backgroundCategory = this.getBackgroundByType(location.type);
        }

        if (!backgroundCategory) {
            return this.getDefaultBackground();
        }

        // Select specific background based on context. Rust gives the variants
        // to try in order (first truthy wins, the last is returned as is, like
        // `a || b || c`); the lookups stay JS property reads
        const plan = locationBackgroundPlan(typeof locationId === 'string' ? locationId : undefined);
        let value;
        for (const step of plan) {
            if (step === '@housing') value = this.getHomeBackground(playerState.housingLevel);
            else if (step === '@office') value = this.getOfficeBackground(playerState.officeLevel);
            else if (step === '@time') value = backgroundCategory[timeOfDay];
            else if (step === '@weather') value = backgroundCategory[this.getWeather()];
            else if (step === '@first') value = Object.values(backgroundCategory)[0];
            else value = backgroundCategory[step];
            if (value) return value;
        }
        return value;
    }

    /**
     * Tier backdrop from VisualProgressionSystem, when that location
     * actually has one. Unknown locations stay on the gradient (#2084).
     */
    tierBackgroundUrl(locationId) {
        const url = this.gameState?.visualProgressionSystem?.getBackgroundUrl?.(locationId);
        if (!url || isAssetMissing(url)) return null;
        const known = this.gameState?.worldMap?.getLocation?.(locationId) || this.backgrounds[locationId];
        return known ? url : null;
    }

    /**
     * Background for a location with the WorldMap's own image layered on top
     * of the gradient, which still shows if the image is missing (#2470)
     */
    getLayeredBackground(locationId) {
        const gradient = this.getBackground(locationId);
        const tierUrl = this.tierBackgroundUrl(locationId);
        if (tierUrl) return `url("${tierUrl}"), ${gradient}`;
        // The starter photo would cover every upgrade. A bought home is its gradient (#2009)
        if (locationId === 'home' && this.getPlayerState().housingLevel !== 'apartment') {
            return gradient;
        }
        const image = this.gameState.worldMap?.getLocation?.(locationId)?.background;
        const match = typeof image === 'string' ? image.match(/url\(["']?([^"')]+)["']?\)/) : null;
        if (!match || isAssetMissing(match[1])) return gradient;
        return `${image}, ${gradient}`;
    }

    /**
     * Paint a (possibly layered) background-image value onto an element
     */
    static paint(element, value) {
        if (!element || !value) return;
        element.style.background = '';
        element.style.backgroundImage = value;
        element.style.backgroundSize = 'cover';
        element.style.backgroundPosition = 'center';
        element.style.backgroundRepeat = 'no-repeat';
    }

    /**
     * Get home background based on housing level
     */
    getHomeBackground(housingLevel) {
        const backgrounds = this.backgrounds.home;
        // Rust: location_background::home_variant (non-strings are the apartment)
        return backgrounds[locationHomeVariant(typeof housingLevel === 'string' ? housingLevel : undefined)];
    }

    /**
     * Get office background based on office level
     */
    getOfficeBackground(officeLevel) {
        const backgrounds = this.backgrounds.office;
        // Rust: location_background::office_variant (non-strings are small)
        return backgrounds[locationOfficeVariant(typeof officeLevel === 'string' ? officeLevel : undefined)];
    }

    /**
     * Get background by location type
     */
    getBackgroundByType(type) {
        // Rust: location_background::type_category. A type that is not one of
        // its keys reads a plain object literal, as the old type map did, so
        // prototype names such as 'constructor' behave as before
        const key = typeof type === 'symbol' ? type : String(type);
        const category = typeof key === 'string' ? locationTypeCategory(key) : undefined;
        return category !== undefined ? this.backgrounds[category] : ({})[key];
    }

    /**
     * Get time of day
     */
    getTimeOfDay() {
        // TimeManager tracks 3-hour slots, not hours (#215, #1285); the shared
        // phase mapping lives in TimeManager.js (#924)
        return dayPhaseForSlot(this.gameState.timeManager?.timeSlot) ?? 'afternoon';
    }

    /**
     * Get weather (simplified)
     */
    getWeather() {
        // The game's real weather (EnvironmentManager rolls it each morning),
        // not a coin flip on every render (#971)
        const env = this.gameState.mainGame?.environmentManager
            || (typeof window !== 'undefined' ? window.game?.environmentManager : null);
        const id = env?.currentWeather?.id;
        return id === 'rainy' || id === 'stormy' ? 'rain' : 'clear';
    }

    /**
     * Get player state for context
     */
    getPlayerState() {
        return {
            housingLevel: this.gameState.housingLevel || 'apartment',
            officeLevel: this.gameState.officeLevel || 'small',
            money: this.gameState.money || 0
        };
    }

    /**
     * Get default background
     */
    getDefaultBackground() {
        return 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)';
    }

    /**
     * Apply background to screen
     */
    applyBackground(locationId, element) {
        const background = this.getLayeredBackground(locationId);
        LocationBackgroundSystem.paint(element, background);
        return background;
    }
}





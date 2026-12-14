/**
 * World Map - Optimized for linear time complexity
 * Uses Maps for O(1) lookups, caches computed values (the accessible-location
 * list is O(n) to build, then cached with an id Set for O(1) checks)
 */

import { MapManager } from './MapManager.js';
import {
    worldMapVehicleGateOk,
    worldMapStatGateOk,
    worldMapMeetsMinimum,
    worldMapFallbackSlots,
    worldMapVehicleUpgrade,
    worldMapSalePrice,
    worldMapSafeFileId
} from '../wasm/core.js';

// Operands Number() converts exactly as a JS relational comparison would. Objects, BigInts,
// symbols and functions keep the plain JS comparison.
const isPlainOperand = (v) => v === null || ['number', 'string', 'boolean', 'undefined'].includes(typeof v);

/** Vehicle gate (Rust): `requiresVehicle` of bus/car/luxury_car needs access level 1/2/3. */
function vehicleGateOk(requiresVehicle, accessLevel) {
    return worldMapVehicleGateOk(typeof requiresVehicle === 'string' ? requiresVehicle : '', accessLevel);
}

/** Stat gate: fails when statVal < required. Two strings compare as strings, so JS keeps those. */
function statGateOk(statVal, required) {
    if (isPlainOperand(statVal) && isPlainOperand(required)
        && !(typeof statVal === 'string' && typeof required === 'string')) {
        return worldMapStatGateOk(Number(statVal), Number(required));
    }
    return !(statVal < required);
}

/**
 * Buying switches vehicles unless it is a downgrade (#2169). Rust handles numeric stats; any
 * other type keeps the JS expression, whose === and string ordering Number() would change.
 */
function vehicleUpgrade(vehicle, current) {
    const a = vehicle.travelSpeed, b = vehicle.accessLevel, c = current.travelSpeed, d = current.accessLevel;
    if (typeof a === 'number' && typeof b === 'number' && typeof c === 'number' && typeof d === 'number') {
        return worldMapVehicleUpgrade(a, b, c, d);
    }
    return a > c || (a === c && b >= d);
}

/** Reputation/money gate: (Number(raw) || 0) >= required; missing or NaN fails closed (#1430). */
function meetsMinimum(raw, required) {
    if (isPlainOperand(required)) return worldMapMeetsMinimum(Number(raw), Number(required));
    return (Number(raw) || 0) >= required;
}

// Location data - indexed by ID for O(1) access
export const LOCATIONS_MAP = new Map();
export const LOCATIONS = [
    {
        id: 'home',
        name: 'Studio Apartment',
        icon: '/assets/icons/locations/home.png',
        description: 'Your small layout. Rent is $500/week.',
        type: 'residence',
        travelTime: 0,
        requiresVehicle: false,
        unlockRequirement: null,
        activities: ['work', 'rest', 'eat', 'study_books', 'online_course', 'meditation', 'presentation_practice', 'data_challenges'],
        position: { x: 12, y: 20 }, // Residential district - south area
        background: 'url("/assets/backgrounds/locations/home.png")'
    },
    {
        id: 'office',
        name: 'Your Office',
        icon: '/assets/icons/locations/office.png',
        description: 'Where you work on client jobs.',
        type: 'work',
        travelTime: 1,
        requiresVehicle: false,
        unlockRequirement: null,
        activities: ['work', 'check_clients', 'team_meeting'],
        position: { x: 15, y: 12 }, // Commercial district - central business area
        background: 'url("/assets/backgrounds/locations/office.png")'
    },
    {
        id: 'library',
        name: 'Public Library',
        icon: '/assets/icons/locations/library.png',
        description: 'Free books and quiet study space.',
        type: 'education',
        travelTime: 1,
        requiresVehicle: false,
        unlockRequirement: null,
        activities: ['study_books', 'research'],
        position: { x: 22, y: 10 }, // Education district - university area (northeast)
        background: 'url("/assets/backgrounds/locations/library.png")'
    },
    {
        id: 'gym',
        name: 'Fitness Center',
        icon: '/assets/icons/locations/gym.png',
        description: 'Train your body, build stamina.',
        type: 'training',
        travelTime: 1,
        requiresVehicle: false,
        unlockRequirement: null,
        activities: ['gym_workout'],
        position: { x: 7, y: 8 }, // Grid coordinates in commercial zone
        background: 'url("/assets/backgrounds/locations/gym.png")'
    },
    {
        id: 'coffee_shop',
        name: 'Coffee Shop',
        icon: '/assets/icons/locations/coffee_shop.png',
        description: 'Grab coffee, meet people, boost focus.',
        type: 'social',
        travelTime: 0,
        requiresVehicle: false,
        unlockRequirement: null,
        activities: ['coffee_network', 'buy_coffee'],
        position: { x: 14, y: 19 }, // Commercial district - main street, accessible from residential
        background: 'url("/assets/backgrounds/locations/coffee_shop.png")'
    },
    {
        id: 'donut_shop',
        name: 'Donut Delights',
        icon: '/assets/icons/locations/donut_shop.png',
        description: 'Sweet treats to boost your mood and energy.',
        type: 'shop',
        travelTime: 1,
        requiresVehicle: false,
        unlockRequirement: null,
        activities: ['buy_donut', 'eat_donut', 'buy_coffee'],
        position: { x: 10, y: 19 }, // Moved to be near other shops in starting town
        background: 'url("/assets/backgrounds/locations/donut_shop.png")',
        layoutType: 'shop'
    },
    {
        id: 'bagel_shop',
        name: 'Bagel Bros',
        icon: '/assets/icons/locations/bagel_shop.png',
        description: 'Hearty bagels for serious work sessions.',
        type: 'shop',
        travelTime: 1,
        requiresVehicle: false,
        unlockRequirement: null,
        activities: ['buy_bagel', 'eat_bagel', 'coffee_network'],
        position: { x: 11, y: 18 }, // Commercial district - shopping strip
        background: 'url("/assets/backgrounds/locations/bagel_shop.png")',
        layoutType: 'shop'
    },
    {
        id: 'flower_store',
        name: 'Flower Shop',
        icon: '/assets/icons/locations/flower_store.png',
        description: 'Fresh flowers. Perfect for gifts.',
        type: 'shop',
        travelTime: 1,
        requiresVehicle: false,
        unlockRequirement: null,
        activities: ['buy_flowers', 'buy_plant'],
        position: { x: 5, y: 19 }, // Grid coordinates in commercial zone
        background: 'url("/assets/backgrounds/locations/flower_store.png")',
        layoutType: 'shop'
    },
    {
        id: 'networking_bar',
        name: 'The Data Lounge',
        icon: '/assets/icons/locations/networking_bar.png',
        description: 'Upscale bar where professionals network.',
        type: 'social',
        travelTime: 2,
        requiresVehicle: false,
        unlockRequirement: { stat: 'charisma', value: 15 },
        activities: ['networking_event', 'meet_investor'],
        position: { x: 17, y: 13 }, // Commercial district - upscale area near downtown
        background: 'url("/assets/backgrounds/locations/networking_bar.png")'
    },
    {
        id: 'bank',
        name: 'First National Bank',
        icon: '/assets/icons/locations/bank.png',
        description: 'Manage savings, loans, and investments.',
        type: 'finance',
        travelTime: 2,
        requiresVehicle: 'bus',
        unlockRequirement: { money: 1000 },
        activities: ['open_savings', 'apply_loan', 'invest'],
        position: { x: 15, y: 8 }, // Grid coordinates in finance zone
        background: 'url("/assets/backgrounds/locations/bank.png")'
    },
    {
        id: 'stock_exchange',
        name: 'Stock Exchange',
        icon: '/assets/icons/locations/stock_exchange.png',
        description: 'Trade stocks and monitor the market.',
        type: 'finance',
        travelTime: 3,
        requiresVehicle: 'bus',
        unlockRequirement: { stat: 'analytics', value: 25 },
        activities: ['buy_stocks', 'sell_stocks', 'analyze_market'],
        position: { x: 19, y: 6 }, // Finance district - downtown core, near bank
        background: 'url("/assets/backgrounds/locations/stock_exchange.png")'
    },
    {
        id: 'city_hall',
        name: 'City Hall',
        icon: '/assets/icons/locations/city_hall.png',
        description: 'Bureaucracy Central. Get your licenses here.',
        type: 'government',
        travelTime: 2,
        requiresVehicle: 'bus',
        unlockRequirement: null,
        activities: ['get_licenses'],
        position: { x: 23, y: 4 }, // Government district - northeast, prominent position
        background: 'url("/assets/backgrounds/locations/city_hall.png")'
    },
    {
        id: 'university',
        name: 'Tech University',
        icon: '/assets/icons/locations/university.png',
        description: 'Learn Data Science. Take real exams.',
        type: 'education',
        travelTime: 2,
        requiresVehicle: 'bus',
        unlockRequirement: null,
        activities: ['take_class'],
        position: { x: 23, y: 9 }, // Education district - university campus, near government
        background: 'url("/assets/backgrounds/locations/university.png")'
    },
    {
        id: 'mall',
        name: 'Shopping Mall',
        icon: '/assets/icons/locations/mall.png',
        description: 'Buy clothes, items, and gifts.',
        type: 'shopping',
        travelTime: 2,
        requiresVehicle: 'bus',
        unlockRequirement: null,
        activities: ['buy_clothes', 'buy_gifts', 'buy_electronics'],
        position: { x: 11, y: 16 }, // Moved to be near other shops in starting town
        background: 'url("/assets/backgrounds/locations/mall.png")'
    },
    {
        id: 'car_dealership',
        name: 'Auto World',
        icon: '/assets/icons/locations/car_dealership.png',
        description: 'Buy vehicles to travel faster and impress clients.',
        type: 'shopping',
        travelTime: 3,
        requiresVehicle: 'bus',
        unlockRequirement: { money: 5000 },
        activities: ['browse_cars', 'buy_car', 'sell_car'],
        position: { x: 26, y: 23 }, // Industrial/commercial edge - car dealership on outskirts
        background: 'url("/assets/backgrounds/locations/car_dealership.png")'
    },
    {
        id: 'downtown',
        name: 'Downtown District',
        icon: '/assets/icons/locations/downtown.png',
        description: 'Premium clients and high-stakes opportunities.',
        type: 'business',
        travelTime: 3,
        requiresVehicle: 'car',
        unlockRequirement: { reputation: 500 },
        activities: ['premium_clients', 'investor_meetings'],
        position: { x: 17, y: 6 }, // Grid coordinates in business zone
        background: 'url("/assets/backgrounds/locations/downtown.png")'
    },
    {
        id: 'tech_hub',
        name: 'Innovation Hub',
        icon: '/assets/icons/locations/tech_hub.png',
        description: 'Startups, accelerators, and venture capitalists.',
        type: 'business',
        travelTime: 4,
        requiresVehicle: 'car',
        unlockRequirement: { stat: 'charisma', value: 40, reputation: 1000 },
        activities: ['startup_networking', 'pitch_investors', 'join_accelerator'],
        position: { x: 21, y: 8 }, // Tech district - innovation hub, near downtown and education
        background: 'url("/assets/backgrounds/locations/tech_hub.png")'
    },
    {
        id: 'luxury_district',
        name: 'Platinum Heights',
        icon: '/assets/icons/locations/luxury_district.png',
        description: 'Ultra-wealthy clients and exclusive events.',
        type: 'elite',
        travelTime: 5,
        requiresVehicle: 'luxury_car',
        unlockRequirement: { reputation: 5000, money: 100000 },
        activities: ['vip_clients', 'gala_events', 'yacht_networking'],
        position: { x: 10, y: 8 },
        background: 'url("/assets/backgrounds/locations/luxury_district.png")'
    },
    {
        id: 'real_estate',
        name: 'Property Investments',
        icon: '/assets/icons/locations/real_estate.png',
        description: 'Buy commercial and residential real estate.',
        type: 'investment',
        travelTime: 3,
        requiresVehicle: 'car',
        unlockRequirement: { money: 50000 },
        activities: ['browse_properties', 'buy_property', 'collect_rent'],
        position: { x: 27, y: 14 }, // Finance district - real estate office, near downtown
        background: 'url("/assets/backgrounds/locations/real_estate.png")'
    }
];

// Build index map for O(1) lookups
LOCATIONS.forEach(loc => LOCATIONS_MAP.set(loc.id, loc));

// Vehicles indexed by ID
export const VEHICLES_MAP = new Map();
export const VEHICLES = [
    {
        id: 'walking',
        name: 'Walking',
        icon: '/assets/icons/vehicles/walking.png',
        price: 0,
        travelSpeed: 1,
        accessLevel: 0,
        reputation: 0,
        description: 'Free but limited range',
        monthlyUpkeep: 0
    },
    {
        id: 'bus_pass',
        name: 'Bus Pass',
        icon: '/assets/icons/vehicles/bus_pass.png',
        price: 50,
        travelSpeed: 2,
        accessLevel: 1,
        reputation: 0,
        description: 'Monthly pass for public transit',
        monthlyUpkeep: 50,
        isMonthly: true
    },
    {
        id: 'used_car',
        name: 'Used Honda',
        icon: '/assets/icons/vehicles/used_car.png',
        price: 5000,
        travelSpeed: 3,
        accessLevel: 2,
        reputation: 5,
        description: 'Reliable and affordable',
        monthlyUpkeep: 100
    },
    {
        id: 'sedan',
        name: 'New Sedan',
        icon: '/assets/icons/vehicles/sedan.png',
        price: 25000,
        travelSpeed: 4,
        accessLevel: 2,
        reputation: 15,
        description: 'Professional appearance',
        monthlyUpkeep: 200
    },
    {
        id: 'sports_car',
        name: 'Sports Car',
        icon: '/assets/icons/vehicles/sports_car.png', // own icon, not used_car's (#1433)
        price: 80000,
        travelSpeed: 5,
        accessLevel: 2,
        reputation: 30,
        description: 'Fast and flashy',
        monthlyUpkeep: 400
    },
    {
        id: 'luxury_car',
        name: 'Luxury Car',
        icon: '/assets/icons/vehicles/luxury_car.png',
        price: 150000,
        travelSpeed: 5,
        accessLevel: 3,
        reputation: 50,
        description: 'Opens doors to elite circles',
        monthlyUpkeep: 600
    }
];

// Build vehicle index
VEHICLES.forEach(v => VEHICLES_MAP.set(v.id, v));

/**
 * WorldMap class - Optimized for linear time complexity
 */
export class WorldMap {
    constructor(gameState) {
        this.gameState = gameState;
        this.currentLocation = 'home';
        this.currentVehicle = 'walking';
        this.ownedVehicles = new Set(['walking']); // Use Set for O(1) lookups
        this.reputationPaidVehicles = new Set(); // Vehicles whose purchase reputation is already earned
        this.visitedLocations = new Set(['home']); // Use Set for O(1) lookups
        this.locationOverrides = {};
        // Session pins added by map progression. Same shape as LOCATIONS (#2014).
        this.addedLocations = new Map();

        // Cache for accessible locations (invalidated on state change)
        this._accessibleCache = null;
        this._cacheInvalid = true;
        // Last road route, so the rendered map can draw the path (#1966)
        this.lastRoute = null;
    }

    /**
     * Get location by ID - O(1) lookup
     */
    getLocation(locationId) {
        const base = LOCATIONS_MAP.get(locationId) || this.addedLocations?.get(locationId);
        const override = this.locationOverrides?.[locationId];
        return base && override ? { ...base, ...override } : base;
    }

    /**
     * All locations (with any event overrides applied) (#984, #2353)
     */
    getLocations() {
        const catalog = LOCATIONS.map(l => this.getLocation(l.id));
        if (!this.addedLocations || this.addedLocations.size === 0) return catalog;
        const extras = [];
        for (const loc of this.addedLocations.values()) {
            extras.push(this.getLocation(loc.id));
        }
        return catalog.concat(extras);
    }

    /**
     * True when id is in the static catalog or was merged in this session.
     */
    hasLocation(locationId) {
        return LOCATIONS_MAP.has(locationId) || !!this.addedLocations?.has(locationId);
    }

    /**
     * Ensure a location is in this map's set (#2014).
     * Catalog ids are already present and are not rewritten.
     * Unknown ids are stored in the same shape as LOCATIONS.
     * @returns {boolean} true when the id is present afterwards
     */
    mergeLocation(partial) {
        if (!partial || typeof partial.id !== 'string' || partial.id.length === 0) return false;
        if (this.hasLocation(partial.id)) return true;

        const x = Number.isFinite(partial.x) ? partial.x : partial.position?.x;
        const y = Number.isFinite(partial.y) ? partial.y : partial.position?.y;
        const name = typeof partial.name === 'string' && partial.name
            ? partial.name
            : partial.id.split('_').filter(Boolean).map(part => part.charAt(0).toUpperCase() + part.slice(1)).join(' ');
        const safeFile = worldMapSafeFileId(partial.id) ? partial.id : 'downtown';
        const location = {
            id: partial.id,
            name,
            icon: typeof partial.icon === 'string' ? partial.icon : `/assets/icons/locations/${safeFile}.png`,
            description: typeof partial.description === 'string' ? partial.description : '',
            type: typeof partial.type === 'string' ? partial.type : 'district',
            travelTime: Number.isFinite(partial.travelTime) ? partial.travelTime : 1,
            requiresVehicle: partial.requiresVehicle || false,
            unlockRequirement: partial.unlockRequirement ?? null,
            activities: Array.isArray(partial.activities) ? partial.activities : [],
            position: {
                x: Number.isFinite(x) ? x : 0,
                y: Number.isFinite(y) ? y : 0
            },
            background: typeof partial.background === 'string'
                ? partial.background
                : `url("/assets/backgrounds/locations/${safeFile}.png")`
        };
        this.addedLocations.set(location.id, location);
        this._invalidateCache();
        return true;
    }

    /**
     * Jump straight to a location without travel cost (dev tools / events) (#984, #2353)
     */
    setCurrentLocation(locationId) {
        if (!this.hasLocation(locationId)) {
            return { success: false, reason: 'Unknown location' };
        }
        this.currentLocation = locationId;
        this.visitedLocations.add(locationId);
        this._invalidateCache();
        return { success: true, location: this.getLocation(locationId) };
    }

    /**
     * Temporarily re-skin a location (e.g. tech_boom turns the library into an
     * Innovation Hub) (#1334). Overrides are persisted via locationOverrides.
     */
    updateLocation(locationId, overrides = {}) {
        if (!this.hasLocation(locationId)) return false;
        this.locationOverrides[locationId] = { ...(this.locationOverrides[locationId] || {}), ...overrides };
        this._invalidateCache(); // cached accessible list holds location objects (#1339)
        return true;
    }

    /**
     * Remove an event re-skin
     */
    resetLocation(locationId) {
        delete this.locationOverrides[locationId];
        this._invalidateCache();
    }

    /**
     * Has the player ever been to this location? Drives the map's "new" marker (#2355)
     */
    hasVisited(locationId) {
        return this.visitedLocations.has(locationId);
    }

    /**
     * The vehicle currently in use; falls back to walking for stale/unknown ids (#1431, #2167)
     */
    _activeVehicle() {
        return VEHICLES_MAP.get(this.currentVehicle) || VEHICLES_MAP.get('walking');
    }

    /**
     * Fingerprint of everything location accessibility depends on, so the cache
     * self-invalidates when money/reputation/stats change (#981, #2354)
     */
    _accessKey() {
        const cs = this.gameState?.characterStats;
        const statPart = cs?.stats ? Object.values(cs.stats).join(',') : '';
        return `${this.currentVehicle}|${this.gameState?.money}|${this.gameState?.reputation}|${statPart}`;
    }

    /**
     * Get current location data - O(1)
     */
    getCurrentLocation() {
        return this.getLocation(this.currentLocation);
    }

    /**
     * Invalidate cache when state changes
     */
    _invalidateCache() {
        this._cacheInvalid = true;
        this._accessibleCache = null;
        this._accessibleIds = null;
    }

    /**
     * Get all accessible locations - O(n) with caching
     */
    getAccessibleLocations() {
        // Return cached result if valid
        const key = this._accessKey();
        if (!this._cacheInvalid && this._accessibleCache && this._accessCacheKey === key) {
            return this._accessibleCache;
        }

        const vehicle = this._activeVehicle();
        const accessLevel = vehicle?.accessLevel || 0;
        const accessible = [];

        // Single pass through locations - O(n)
        for (const location of LOCATIONS) {
            if (!this._passesGates(location, accessLevel)) continue;

            // Return the event re-skinned version, if any (#1339)
            accessible.push(this.getLocation(location.id));
        }

        // Pins merged by map progression use the same gates (#2014)
        if (this.addedLocations) {
            for (const location of this.addedLocations.values()) {
                if (!this._passesGates(location, accessLevel)) continue;
                accessible.push(this.getLocation(location.id));
            }
        }

        // Cache result, plus an id Set so canTravelTo() is O(1) (#1435)
        this._accessibleCache = accessible;
        this._accessibleIds = new Set(accessible.map(l => l.id));
        this._accessCacheKey = key;
        this._cacheInvalid = false;

        return accessible;
    }

    /**
     * Vehicle and unlock gates for one location, checked in order so the stat lookup only
     * runs when the vehicle gate passes. The rules are in Rust (world_map.rs).
     */
    _passesGates(location, accessLevel) {
        if (!vehicleGateOk(location.requiresVehicle, accessLevel)) return false;
        const req = location.unlockRequirement;
        if (req) {
            if (req.stat) {
                const statVal = this.gameState.characterStats?.getStat(req.stat) || 0;
                if (!statGateOk(statVal, req.value)) return false;
            }
            // Missing/NaN values count as 0 so the gates fail closed (#1430)
            if (req.reputation && !meetsMinimum(this.gameState.reputation, req.reputation)) return false;
            if (req.money && !meetsMinimum(this.gameState.money, req.money)) return false;
        }
        return true;
    }

    /**
     * Check if can travel to location - O(1) once the accessible list is cached
     * (rebuilding it after a state change is O(n)) (#1435)
     */
    canTravelTo(locationId) {
        const location = LOCATIONS_MAP.get(locationId) || this.addedLocations?.get(locationId);
        if (!location) return { can: false, reason: 'Unknown location' };

        const accessible = this.getAccessibleLocations();
        const ids = this._accessibleIds || new Set(accessible.map(l => l.id));
        const isAccessible = ids.has(locationId);

        if (!isAccessible) {
            return { can: false, reason: 'Location not accessible with current vehicle/stats' };
        }

        // Report the same slot cost travelTo() will actually charge (#985)
        return {
            can: true,
            travelTime: this.getTravelSlots(locationId),
            baseTravelTime: location.travelTime
        };
    }

    /**
     * Road route and slot cost from here to locationId. 0 slots when already
     * there (#1434, #2168). Falls back to the authored travelTime only when
     * the city has no road route (every current location pair does).
     */
    _planTrip(locationId) {
        // Session pins (#2014) live in addedLocations, so resolve both sources
        const location = LOCATIONS_MAP.get(locationId) || this.addedLocations?.get(locationId);
        const speed = this._activeVehicle()?.travelSpeed || 1;
        if (!location || locationId === this.currentLocation) {
            return { slots: 0, path: [], visuals: [] };
        }
        const from = LOCATIONS_MAP.get(this.currentLocation) || this.addedLocations?.get(this.currentLocation);
        if (from?.position && location.position) {
            const route = MapManager.shared().planTravel(from.position, location.position, speed);
            if (route.path.length >= 2) {
                return { slots: route.slots, path: route.path, visuals: route.visuals };
            }
        }
        return {
            slots: worldMapFallbackSlots(location.travelTime, speed),
            path: [],
            visuals: []
        };
    }

    /**
     * Time slots a trip costs with the current vehicle. 0 when already there (#1434, #2168).
     */
    getTravelSlots(locationId) {
        return this._planTrip(locationId).slots;
    }

    /**
     * Travel to a location. Slot cost is the road route from where you are.
     */
    travelTo(locationId) {
        const check = this.canTravelTo(locationId);
        if (!check.can) return check;

        const location = this.getLocation(locationId);

        // Staying put is free (#1434, #2168)
        if (locationId === this.currentLocation) {
            return { success: true, location, timeCost: 0, alreadyHere: true, path: [] };
        }

        // Stale/unknown vehicle ids fall back to walking instead of crashing (#1431, #2167)
        if (!VEHICLES_MAP.has(this.currentVehicle)) {
            this.currentVehicle = 'walking';
        }
        const plan = this._planTrip(locationId);

        this.currentLocation = locationId;
        this.visitedLocations.add(locationId); // Set.add is O(1)
        this.lastRoute = plan;

        // Invalidate cache
        this._invalidateCache();

        // Companions travel with the player. MapProgressionSystem has no
        // travelToLocation; this is the location-travel path (#1705).
        const followers = this.gameState?.mapProgressionSystem?.bringFollowingNPCs?.(locationId) || [];

        return {
            success: true,
            location,
            timeCost: plan.slots,
            path: plan.path,
            followers
        };
    }

    /**
     * Get vehicle details - O(1)
     */
    getVehicle(vehicleId) {
        return VEHICLES_MAP.get(vehicleId);
    }

    /**
     * Buy a vehicle - O(1)
     */
    buyVehicle(vehicleId) {
        const vehicle = VEHICLES_MAP.get(vehicleId);
        if (!vehicle) return { success: false, reason: 'Unknown vehicle' };

        // Ownership first, so re-buying reports the real reason (#1432)
        if (this.ownedVehicles.has(vehicleId)) { // Set.has is O(1)
            return { success: false, reason: 'Already own this vehicle' };
        }

        // Cars need a Driver's License from City Hall (#1536)
        const legal = this.gameState.legalSystem;
        if (vehicle.id !== 'walking' && vehicle.id !== 'bus_pass' && legal?.hasLicense && !legal.hasLicense('drivers_license')) {
            return { success: false, reason: "You need a Driver's License (City Hall) to buy a car" };
        }

        if (this.gameState.money < vehicle.price) {
            return { success: false, reason: 'Not enough money' };
        }

        this.gameState.money -= vehicle.price;
        this.ownedVehicles.add(vehicleId); // Set.add is O(1)
        // Only switch if the new vehicle isn't a downgrade (#2169)
        const current = this._activeVehicle();
        const switched = !current || vehicleUpgrade(vehicle, current);
        if (switched) this.currentVehicle = vehicleId;

        // Invalidate cache (vehicle change affects accessibility)
        this._invalidateCache();

        // Reputation is earned once per vehicle. Selling and rebuying used to pay it again
        // (+5 for a net $2,500 on the Used Honda), so reputation could be farmed (playtest).
        let reputationGained = 0;
        if (!this.reputationPaidVehicles.has(vehicleId)) {
            this.reputationPaidVehicles.add(vehicleId);
            reputationGained = vehicle.reputation;
            this.gameState.reputation += reputationGained;
        }

        return { success: true, vehicle, switched, reputationGained };
    }

    /**
     * Switch to a different owned vehicle - O(1)
     */
    switchVehicle(vehicleId) {
        if (!this.ownedVehicles.has(vehicleId)) { // Set.has is O(1)
            return { success: false, reason: 'You don\'t own this vehicle' };
        }

        this.currentVehicle = vehicleId;
        this._invalidateCache(); // Vehicle change affects accessibility

        return { success: true };
    }

    /**
     * Sell a vehicle - O(1)
     * Returns 50% of the vehicle's purchase price
     */
    sellVehicle(vehicleId) {
        const vehicle = VEHICLES_MAP.get(vehicleId);
        if (!vehicle) return { success: false, reason: 'Unknown vehicle' };

        if (!this.ownedVehicles.has(vehicleId)) { // Set.has is O(1)
            return { success: false, reason: 'You don\'t own this vehicle' };
        }

        if (vehicleId === 'walking') {
            return { success: false, reason: 'Cannot sell the walking option' };
        }

        // Calculate sale price (50% of purchase price)
        const salePrice = worldMapSalePrice(vehicle.price);

        // Remove from owned vehicles
        this.ownedVehicles.delete(vehicleId); // Set.delete is O(1)

        // Credit money
        this.gameState.money += salePrice;

        // Fall back to walking if selling current vehicle
        if (this.currentVehicle === vehicleId) {
            this.currentVehicle = 'walking';
        }

        this._invalidateCache();

        return { success: true, vehicle, salePrice };
    }

    /**
     * Get activities available at current location - O(1)
     */
    getCurrentActivities() {
        const location = this.getCurrentLocation();
        return location?.activities || [];
    }

    /**
     * Serialize for saving
     */
    toJSON() {
        return {
            currentLocation: this.currentLocation,
            currentVehicle: this.currentVehicle,
            ownedVehicles: Array.from(this.ownedVehicles), // Convert Set to Array
            rewardedVehicles: Array.from(this.reputationPaidVehicles),
            visitedLocations: Array.from(this.visitedLocations), // Convert Set to Array
            locationOverrides: this.locationOverrides
        };
    }

    /**
     * Load from saved data
     */
    fromJSON(data) {
        if (!data) return;
        // Drop unknown ids from older/corrupt saves (#1431)
        const owned = (Array.isArray(data.ownedVehicles) ? data.ownedVehicles : ['walking'])
            .filter(id => VEHICLES_MAP.has(id));
        this.ownedVehicles = new Set(['walking', ...owned]);
        // Saves from before this field: every vehicle they own already paid its reputation
        this.reputationPaidVehicles = Array.isArray(data.rewardedVehicles)
            ? new Set(data.rewardedVehicles.filter(id => VEHICLES_MAP.has(id)))
            : new Set(owned);
        const cv = data.currentVehicle;
        this.currentVehicle = (cv && VEHICLES_MAP.has(cv) && this.ownedVehicles.has(cv)) ? cv : 'walking';
        this.currentLocation = LOCATIONS_MAP.has(data.currentLocation) ? data.currentLocation : 'home';
        this.visitedLocations = new Set(data.visitedLocations || ['home']);
        this.locationOverrides = (data.locationOverrides && typeof data.locationOverrides === 'object') ? data.locationOverrides : {};
        this._invalidateCache();
    }
}

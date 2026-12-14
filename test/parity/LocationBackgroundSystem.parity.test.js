/**
 * Parity: LocationBackgroundSystem selection rules (type categories, housing and office
 * variants, variant precedence per location) now come from Rust/WASM
 * (location_background.rs). The frozen JS module and the live one must return the same
 * value (Object.is) for seeded locations, types, time slots, weather and levels, including
 * prototype keys, non-string ids and levels, overridden time and weather, and missing fields.
 */
import { describe, it, expect } from 'vitest';
import { LocationBackgroundSystem } from '../../src/js/game/LocationBackgroundSystem.js';
import { LocationBackgroundSystem as ReferenceSystem } from './reference/LocationBackgroundSystem.js';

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

const pickFrom = (r, list) => list[Math.floor(r() * list.length)];

const PROTO = ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf', 'isPrototypeOf'];
const SYM = Symbol('loc');
const IDS = [
    'home', 'coffee_shop', 'office', 'downtown', 'library', 'gym', 'tech_hub', 'luxury_district',
    'shop', 'finance', 'government', 'shopping', 'investment', 'apt2', 'bank', 'mall', 'park', '',
    'Home', 'home ', ...PROTO, 5, 0, null, undefined, SYM, { toString: () => 'home' },
    { toString: () => 'downtown' }, 'home\uD800'
];
const TYPES = [
    'residence', 'work', 'social', 'education', 'training', 'shop', 'finance', 'government',
    'shopping', 'business', 'elite', 'investment', 'unknown', '', 'Residence', ...PROTO,
    undefined, null, 3, SYM, { toString: () => 'residence' }, 'work\uDC00'
];
const SLOTS = [0, 1, 2, 3, 4, 5, 6, -1, NaN, undefined, null, '3', '5', 2.5, Infinity];
const WEATHER = ['rainy', 'stormy', 'sunny', 'cloudy', undefined, 'rain'];
const HOUSING = ['apartment', 'condo', 'house', 'mansion', 'Mansion', '', undefined, null, 0, 7, {}, 'mansion\uD800'];
const OFFICE = ['small', 'medium', 'large', 'executive', 'Executive', '', undefined, null, 1, {}];
const PHASE_OVERRIDES = ['morning', 'afternoon', 'evening', 'night', 'day', 'default', 'rain', 'clear',
    ...PROTO, undefined, null, 4, ''];
const IMAGES = ['url("/assets/backgrounds/locations/home.png")', "url('/a/b.png')", 'url(/x/y.jpg)',
    'none', '', undefined, 7, 'linear-gradient(red, blue)'];

function makeState(r) {
    const id = pickFrom(r, IDS);
    const found = r() < 0.9;
    const location = {
        type: pickFrom(r, TYPES),
        background: pickFrom(r, IMAGES)
    };
    const weatherId = pickFrom(r, WEATHER);
    const state = {
        timeManager: r() < 0.9 ? { timeSlot: pickFrom(r, SLOTS) } : undefined,
        housingLevel: pickFrom(r, HOUSING),
        officeLevel: pickFrom(r, OFFICE),
        money: 0,
        mainGame: { environmentManager: weatherId === undefined ? undefined : { currentWeather: { id: weatherId } } },
        worldMap: { getLocation: () => (found ? location : null) }
    };
    if (r() < 0.3) {
        state.visualProgressionSystem = {
            getBackgroundUrl: (loc) => (r() < 0.5 ? `/assets/backgrounds/locations/${String(loc)}/tier.png` : null)
        };
    }
    const overrides = {};
    if (r() < 0.15) overrides.time = pickFrom(r, PHASE_OVERRIDES);
    if (r() < 0.15) overrides.weather = pickFrom(r, PHASE_OVERRIDES);
    return { id, state, overrides };
}

function build(Klass, state, overrides) {
    const system = new Klass(state);
    if ('time' in overrides) system.getTimeOfDay = () => overrides.time;
    if ('weather' in overrides) system.getWeather = () => overrides.weather;
    return system;
}

describe('LocationBackgroundSystem selection parity', () => {
    it('getBackground and getLayeredBackground match the frozen JS over seeded states', () => {
        const r = prng(20261213);
        const hits = { home: 0, office: 0, coffee: 0, downtown: 0, byType: 0, proto: 0, undef: 0, dflt: 0 };
        const N = 6000;
        for (let i = 0; i < N; i++) {
            const seed = Math.floor(r() * 2 ** 31);
            // Both sides get identical states (the tier-url callback draws from its own prng)
            const a = makeState(prng(seed));
            const b = makeState(prng(seed));
            const ref = build(ReferenceSystem, a.state, a.overrides);
            const live = build(LocationBackgroundSystem, b.state, b.overrides);

            const want = ref.getBackground(a.id);
            const got = live.getBackground(b.id);
            expect(Object.is(got, want), `case ${i} id=${String(a.id)}`).toBe(true);
            expect(live.getLayeredBackground(b.id)).toBe(ref.getLayeredBackground(a.id));

            if (a.id === 'home') hits.home++;
            if (a.id === 'office') hits.office++;
            if (a.id === 'coffee_shop') hits.coffee++;
            if (a.id === 'downtown') hits.downtown++;
            if (want === undefined) hits.undef++;
            else if (typeof want !== 'string') hits.proto++;
            if (want === ref.getDefaultBackground()) hits.dflt++;
            if (typeof a.id !== 'string' || !(a.id in ref.backgrounds)) {
                if (typeof want === 'string' && want !== ref.getDefaultBackground()) hits.byType++;
            }
        }
        // Non-vacuity: every rule branch and the odd JS results were exercised
        for (const [k, v] of Object.entries(hits)) expect(v, k).toBeGreaterThan(20);
    });

    it('home, office and type lookups match the frozen JS for every level and type', () => {
        const ref = new ReferenceSystem({});
        const live = new LocationBackgroundSystem({});
        for (const level of HOUSING) expect(live.getHomeBackground(level)).toBe(ref.getHomeBackground(level));
        for (const level of OFFICE) expect(live.getOfficeBackground(level)).toBe(ref.getOfficeBackground(level));
        // Each instance builds its own backgrounds objects, so a category result
        // must be the SAME key's object in each instance; anything else (undefined,
        // prototype members such as Object.prototype.constructor) must be identical
        let categoryHits = 0;
        for (const type of TYPES) {
            const want = ref.getBackgroundByType(type);
            const got = live.getBackgroundByType(type);
            const key = Object.keys(ref.backgrounds).find(k => ref.backgrounds[k] === want);
            if (key !== undefined) categoryHits++;
            const expected = key !== undefined ? live.backgrounds[key] : want;
            expect(Object.is(got, expected), String(typeof type === 'symbol' ? type.toString() : type)).toBe(true);
        }
        expect(categoryHits).toBeGreaterThan(5);
        expect(live.backgrounds).toEqual(ref.backgrounds);
    });
});

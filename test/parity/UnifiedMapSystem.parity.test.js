/**
 * Parity: UnifiedMapSystem's grid-to-screen math now comes from Rust/WASM (unified_map.rs:
 * mapGridToScreen, mapZoneScreenRect, mapGrassCheckerCells, mapGridLineOffsets,
 * mapSecondaryRoadOffsets). The frozen pre-port class and the live class render the whole
 * local map into a recording PixiJS stub over seeded screens, grid sizes, zones and
 * locations, and every draw call (with -0 and NaN told apart) must match exactly.
 */
import { describe, it, expect, vi } from 'vitest';

const zoneBox = { zones: [] };

vi.mock('../../src/js/data/mapZones.js', () => ({
    getAllZones: () => zoneBox.zones,
}));

vi.mock('pixi.js', () => {
    class Recorder {
        constructor() {
            this.calls = [];
            this.anchor = { set: (...a) => this.calls.push(['anchor', ...a]) };
            this.scale = { x: 1, y: 1 };
        }
    }
    const methods = [
        'beginFill', 'lineStyle', 'drawRect', 'drawCircle', 'drawEllipse',
        'drawRoundedRect', 'moveTo', 'lineTo', 'quadraticCurveTo',
    ];
    class Graphics extends Recorder {}
    for (const m of methods) {
        Graphics.prototype[m] = function (...args) {
            this.calls.push([m, ...args]);
            return this;
        };
    }
    Graphics.prototype.on = function (event) {
        this.calls.push(['on', event]);
        return this;
    };
    class Text extends Recorder {
        constructor(text, style) {
            super();
            this.text = text;
            this.style = { ...style };
        }
    }
    class Container {
        constructor() {
            this.children = [];
        }
        addChild(c) {
            this.children.push(c);
            return c;
        }
        removeChildren() {
            const r = this.children;
            this.children = [];
            return r;
        }
    }
    const Assets = { load: () => new Promise(() => {}) };
    return { Graphics, Text, Container, Application: class {}, Sprite: class {}, Assets };
});

const { UnifiedMapSystem } = await import('../../src/js/game/UnifiedMapSystem.js');
const { UnifiedMapSystem: Reference } = await import('./reference/UnifiedMapSystem.js');
const PIXI = await import('pixi.js');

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

// A coordinate: usually a small integer, sometimes fractional, negative, NaN, -0, a numeric
// string, null, undefined or a non-numeric string.
function coord(r, span = 34) {
    const k = r();
    if (k < 0.04) return NaN;
    if (k < 0.06) return -0;
    if (k < 0.08) return String(Math.floor(r() * span));
    if (k < 0.09) return null;
    if (k < 0.10) return undefined;
    if (k < 0.11) return 'abc';
    if (k < 0.2) return r() * span - 4;
    return Math.floor(r() * span) - 2;
}

function extent(r) {
    const k = r();
    if (k < 0.04) return 0;
    if (k < 0.07) return NaN;
    if (k < 0.09) return -50;
    if (k < 0.11) return String(Math.floor(r() * 400));
    if (k < 0.3) return r() * 700;
    return Math.floor(r() * 700) + 1;
}

function gridSize(r) {
    const k = r();
    if (k < 0.5) return 30;
    if (k < 0.55) return 0;
    if (k < 0.6) return NaN;
    if (k < 0.63) return -10;
    if (k < 0.66) return '45';
    if (k < 0.8) return r() * 90;
    return Math.floor(r() * 90) + 1;
}

const TYPES = ['residential', 'commercial', 'park', 'mystery'];

function makeCase(r) {
    zoneBox.zones = Array.from({ length: Math.floor(r() * 6) }, (_, i) => ({
        id: `z${i}`,
        type: TYPES[Math.floor(r() * TYPES.length)],
        bounds: { minX: coord(r), minY: coord(r), maxX: coord(r), maxY: coord(r) },
    }));
    const ids = ['home', 'bank', 'mall', 'office', 'downtown', 'nowhere'];
    const locations = Array.from({ length: Math.floor(r() * 7) }, (_, i) => {
        const loc = {
            id: ids[Math.floor(r() * ids.length)] + i,
            name: `Loc${i}`,
            type: ['work', 'finance', 'elite', 'other'][Math.floor(r() * 4)],
        };
        if (r() < 0.4) loc.id = ids[Math.floor(r() * ids.length)];
        if (r() > 0.1) loc.position = { x: coord(r), y: coord(r) };
        const ic = r();
        if (ic < 0.3) loc.icon = 'B';
        else if (ic < 0.5) loc.icon = '/img/x.png';
        return loc;
    });
    const current = locations.length && r() < 0.8 ? locations[Math.floor(r() * locations.length)] : null;
    const visited = new Set(locations.filter(() => r() < 0.5).map((l) => l.id));
    const worldMap = r() < 0.1 ? null : {
        currentLocation: current?.id,
        getAccessibleLocations: () => locations,
        getCurrentLocation: () => current,
        hasVisited: (id) => visited.has(id),
    };
    return {
        width: extent(r),
        height: extent(r),
        gridSize: gridSize(r),
        worldMap,
        seed: Math.floor(r() * 1e9),
    };
}

const num = (v) => (typeof v === 'number' ? (Object.is(v, -0) ? '-0' : String(v)) : v);
const dump = (child) => JSON.stringify(
    {
        calls: child.calls,
        text: child.text,
        style: child.style,
        x: child.x,
        y: child.y,
        alpha: child.alpha,
        interactive: child.interactive,
        cursor: child.cursor,
    },
    (_k, v) => num(v),
);

function render(Cls, c) {
    const sys = Object.create(Cls.prototype);
    sys.gridSize = c.gridSize;
    sys.app = { screen: { width: c.width, height: c.height } };
    sys.game = c.worldMap ? { worldMap: c.worldMap } : {};
    sys.layers = {};
    for (const n of ['grass', 'zones', 'parks', 'roads', 'buildings', 'locations', 'ui']) {
        sys.layers[n] = new PIXI.Container();
    }
    const realRandom = Math.random;
    Math.random = prng(c.seed);
    try {
        sys.renderLocalMap();
    } finally {
        Math.random = realRandom;
    }
    const out = {};
    for (const [n, layer] of Object.entries(sys.layers)) out[n] = layer.children.map(dump);
    return out;
}

describe('UnifiedMapSystem render parity', () => {
    it('draws exactly what the frozen JS drew over seeded maps', () => {
        const r = prng(20261213);
        const hits = { grassCells: 0, zoneRects: 0, nanZone: 0, secondaryRoads: 0, buildings: 0, trees: 0, newDots: 0 };
        const N = 1500;
        for (let i = 0; i < N; i++) {
            const c = makeCase(r);
            const live = render(UnifiedMapSystem, c);
            const ref = render(Reference, c);
            expect(live, `case ${i}`).toEqual(ref);
            if (ref.grass[0]?.includes('"drawRect","0","0","15","15"')) hits.grassCells++;
            hits.zoneRects += ref.zones.length;
            if (ref.zones.some((z) => z.includes('NaN'))) hits.nanZone++;
            if (ref.roads.some((s) => s.includes('5592405'))) hits.secondaryRoads++;
            hits.buildings += ref.buildings.length;
            hits.trees += ref.parks.length;
            hits.newDots += ref.locations.filter((s) => s.includes('"beginFill","16096779","1"')).length;
        }
        // Non-vacuity: every branch the port touches was exercised
        expect(hits.grassCells).toBeGreaterThan(N / 2);
        expect(hits.zoneRects).toBeGreaterThan(2000);
        expect(hits.nanZone).toBeGreaterThan(50);
        expect(hits.secondaryRoads).toBeGreaterThan(N / 2);
        expect(hits.buildings).toBeGreaterThan(1000);
        expect(hits.trees).toBeGreaterThan(1000);
        expect(hits.newDots).toBeGreaterThan(100);
    });

    it('matches the frozen JS at the canonical 30-tile grid and an 800x600 screen', () => {
        const r = prng(7);
        for (let i = 0; i < 200; i++) {
            const c = { ...makeCase(r), width: 800, height: 600, gridSize: 30 };
            expect(render(UnifiedMapSystem, c)).toEqual(render(Reference, c));
        }
    });
});

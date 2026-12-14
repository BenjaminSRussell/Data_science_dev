/**
 * Parity: NPCImageMapper.getNPCImage. The string hash, image variant and placeholder colour
 * now come from Rust/WASM (crates/ds-core/src/npc_image.rs). The frozen original
 * (reference/NPCImageMapper.js) and the live module must return the same path or SVG data
 * URI for seeded NPCs: missing and non-string fields, known ids, every type, long strings
 * that overflow int32, non-Latin text and lone surrogates.
 */
import { describe, it, expect, vi } from 'vitest';

// The real blocklist lists no /assets/npcs/ file, so getNPCImage never reaches the
// placeholder (and its Rust colour) on its own. Both the live module and the frozen
// reference import this same module, so this mock also marks generated paths with an odd
// variant, and custom images whose name has an odd length, as missing for both.
vi.mock('../../src/js/assets/MissingAssetBlocklist.js', async (importOriginal) => {
    const actual = await importOriginal();
    return {
        ...actual,
        isAssetMissing: (path) => actual.isAssetMissing(path)
            || /^\/assets\/npcs\/[^/]*_[13579]\.png$/.test(path)
            || (/^\/assets\/custom\//.test(path) && path.length % 2 === 1),
    };
});
import { getNPCImage, getAllNPCImagePaths } from '../../src/js/utils/NPCImageMapper.js';
import {
    getNPCImage as refGetNPCImage,
    getAllNPCImagePaths as refGetAllNPCImagePaths,
} from './reference/NPCImageMapper.js';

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

const TYPES = ['mentor', 'business', 'investor', 'shopkeeper', 'friend', 'rival', 'criminal', 'romance',
    'authority', 'service', 'client', 'unknown', '', undefined, null, 7, 'constructor'];
const IDS = ['alex_rivera', 'vinnie_shark', 'the_broker', 'zero_cool', 'emma_bloom', 'player'];
const ALPHABET = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ _-0123456789&<>éßŁ日本語😀\uD800\uDFFF';

function text(r, max) {
    const n = Math.floor(r() * max);
    let s = '';
    for (let i = 0; i < n; i++) s += ALPHABET[Math.floor(r() * ALPHABET.length)];
    return s;
}

function npc(r) {
    const u = r();
    if (u < 0.02) return undefined;
    if (u < 0.03) return 'not an npc';
    const o = {};
    if (r() < 0.85) o.id = r() < 0.15 ? IDS[Math.floor(r() * IDS.length)] : text(r, 30);
    if (r() < 0.9) o.type = TYPES[Math.floor(r() * TYPES.length)];
    if (r() < 0.7) o.personality = r() < 0.1 ? 42 : text(r, 60);
    if (r() < 0.8) o.name = r() < 0.05 ? null : text(r, 40);
    if (r() < 0.05) o.image = `/assets/custom/${text(r, 8)}.png`;
    return o;
}

// A lone surrogate in a placeholder's initials makes encodeURIComponent throw URIError, in
// the original too (kept on purpose). Parity then means both throw the same error.
function outcome(fn) {
    try {
        return fn();
    } catch (e) {
        return `throws ${e.name}: ${e.message}`;
    }
}

describe('NPCImageMapper parity', () => {
    it('getNPCImage matches the frozen JS over seeded NPCs', () => {
        const r = prng(1765);
        let placeholders = 0;
        let generated = 0;
        let throws = 0;
        for (let i = 0; i < 5000; i++) {
            const n = npc(r);
            const want = outcome(() => refGetNPCImage(n));
            expect(outcome(() => getNPCImage(n))).toBe(want);
            if (want.startsWith('throws')) throws++;
            else if (want.startsWith('data:')) placeholders++;
            else if (/_[0-9]\.png$/.test(want)) generated++;
        }
        // Both Rust paths must be exercised: the hashed variant and the placeholder colour.
        expect(generated).toBeGreaterThan(500);
        expect(placeholders).toBeGreaterThan(500);
        // The URIError path is rare (a surrogate must land on a word's first character).
        expect(throws).toBeLessThan(placeholders);
    });

    it('getAllNPCImagePaths matches the frozen JS', () => {
        const r = prng(42);
        const npcs = Array.from({ length: 200 }, () => npc(r));
        expect(outcome(() => getAllNPCImagePaths(npcs))).toEqual(outcome(() => refGetAllNPCImagePaths(npcs)));
        // Without lone surrogates nothing throws, so the whole list is compared.
        const clean = npcs.map((n) => (n && typeof n.name === 'string'
            ? { ...n, name: n.name.replace(/[\uD800-\uDFFF]/g, '') } : n));
        const want = refGetAllNPCImagePaths(clean);
        expect(getAllNPCImagePaths(clean)).toEqual(want);
    });

    it('the real blocklist has no generated NPC path (why the mock above is needed)', async () => {
        const real = await vi.importActual('../../src/js/assets/MissingAssetBlocklist.js');
        expect([...real.MISSING_ASSETS].some((p) => p.includes('assets/npcs/'))).toBe(false);
        expect(real.isAssetMissing('/assets/npcs/friend_0.png')).toBe(false);
        expect(real.isAssetMissing('')).toBe(true);
    });
});

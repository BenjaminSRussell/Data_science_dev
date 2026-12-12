/**
 * Parity: DialogueTreeSystem (port item 26). The relationship tier, the level trees are cached
 * under and the cache bound now come from Rust/WASM (dialogue_tree.rs). The frozen pre-port
 * system and the live one must give the same tiers and trees, and keep the same cache keys,
 * over seeded NPCs and relationship levels.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { DialogueTreeSystem, relationshipTier } from '../../src/js/game/dialogue/DialogueTreeSystem.js';
import { ReferenceDialogueTreeSystem, referenceRelationshipTier } from './reference/DialogueTreeSystem.js';
import { CHARACTER_STORIES } from '../../src/js/game/dialogue/DeepCharacterStories.js';

function prng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a * 1103515245 + 12345) >>> 0;
        return a / 4294967296;
    };
}

const LEVELS = [NaN, undefined, null, '45', 'x', -0, -2.5, 0, 2.5, 29.4, 29.5, 30, 59.5, 60, 99, Infinity, -Infinity];
const PERSONALITIES = ['friendly', 'professional', 'competitive', 'mysterious', 'grumpy', 'generous', 'aggressive', 'greedy', undefined];
const TYPES = ['mentor', 'investor', 'rival', 'unknown', undefined];

const plain = (tree) => (tree ? JSON.parse(JSON.stringify({ id: tree.npcId, nodes: [...tree.nodes.entries()] })) : tree);

describe('DialogueTreeSystem parity', () => {
    afterEach(() => vi.restoreAllMocks());

    it('gives the same tiers', () => {
        for (const level of LEVELS) expect(relationshipTier(level), String(level)).toBe(referenceRelationshipTier(level));
    });

    it('builds and caches the same trees over seeded NPCs and levels', () => {
        const storyIds = Object.keys(CHARACTER_STORIES);
        const r = prng(26000);
        const npcs = {};
        for (let n = 0; n < 40; n++) {
            const id = n < storyIds.length && n % 2 === 0 ? storyIds[n] : `npc_${n}`;
            npcs[id] = { id, name: `Sam ${n}`, personality: PERSONALITIES[n % PERSONALITIES.length], type: TYPES[n % TYPES.length] };
        }
        const ids = Object.keys(npcs);
        const systems = [new DialogueTreeSystem(), new ReferenceDialogueTreeSystem()];
        systems.forEach((s) => s.setNPCManager({ getNPC: (id) => npcs[id] }));
        for (let i = 0; i < 600; i++) {
            const id = r() < 0.03 ? 'missing' : ids[Math.floor(r() * ids.length)];
            const level = r() < 0.3 ? LEVELS[Math.floor(r() * LEVELS.length)] : r() * 100;
            const flags = r() < 0.5 ? null : { a_flag: r() < 0.5, b_flag: true };
            const options = [undefined, { isFirstMeeting: true }, { isFirstMeeting: false }][Math.floor(r() * 3)];
            vi.spyOn(console, 'warn').mockImplementation(() => {});
            const trees = systems.map((s) => plain(s.getTree(id, level, flags, options)));
            expect(trees[0], `call ${i}: ${id} at ${String(level)}`).toStrictEqual(trees[1]);
            expect([...systems[0].treeCache.keys()]).toStrictEqual([...systems[1].treeCache.keys()]);
        }
        expect(systems[0].treeCache.size).toBeLessThanOrEqual(DialogueTreeSystem.MAX_CACHE);
        expect(DialogueTreeSystem.MAX_CACHE).toBe(ReferenceDialogueTreeSystem.MAX_CACHE);
    });
});

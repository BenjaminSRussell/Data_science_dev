/**
 * Parity: NPCManager greetings (item 30, greeting slice). The template pool for a relationship,
 * the personality fallback greetings and the pick from a pool now come from Rust/WASM
 * (npc_greetings.rs). The live getGreetingPool, getDynamicGreeting and template pick must give
 * the same pools and lines as the frozen code over edge relationships, every NPC's personality,
 * odd personalities, and seeded draws, with Math.random pinned.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { NPCManager, DIALOGUE_TEMPLATES } from '../../src/js/game/NPCManager.js';
import { npcGreetingPick } from '../../src/js/wasm/core.js';
import { referenceGreetingPool, referenceDynamicGreeting, referenceTemplatePick } from './reference/NPCGreetings.js';

function prng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a * 1103515245 + 12345) >>> 0;
        return a / 4294967296;
    };
}

const RELATIONSHIPS = [NaN, undefined, null, '50', 'x', -Infinity, -5, -0, 0, 39.9, 40, 59.9, 60, 79.9, 80, 100, Infinity];
const FIRST = [undefined, null, false, true, 0, 1, '', 'yes'];
const ODD_PERSONALITIES = [undefined, null, '', 'grumpy', 'unknown', 42, 'Friendly'];

describe('NPCManager greeting parity', () => {
    afterEach(() => vi.restoreAllMocks());
    const mgr = new NPCManager({});

    it('picks the same template pool', () => {
        for (const rel of RELATIONSHIPS) {
            for (const first of FIRST) {
                expect(mgr.getGreetingPool(rel, first), `${String(rel)} ${String(first)}`)
                    .toBe(referenceGreetingPool(DIALOGUE_TEMPLATES, rel, first));
            }
        }
    });

    it('gives the same personality and template greetings over seeded draws', () => {
        const personalities = [...mgr.getAllNPCs().map((n) => n.personality), ...ODD_PERSONALITIES];
        const draws = [0, 0.3333, 0.5, 0.6667, 0.9999999];
        for (let i = 0; i < 2000; i++) {
            const r = prng(30300 + i);
            const personality = personalities[Math.floor(r() * personalities.length)];
            const rel = r() < 0.2 ? RELATIONSHIPS[Math.floor(r() * RELATIONSHIPS.length)] : r() * 110 - 5;
            const first = r() < 0.2;
            const root = r() < 0.1 ? { text: r() < 0.5 ? 'Root line' : '' } : null;
            const draw = i < draws.length ? draws[i] : r();
            const out = [
                [mgr.getDynamicGreeting.bind(mgr), (n, rl) => mgr.getGreetingPool(rl, first)],
                [referenceDynamicGreeting, (n, rl) => referenceGreetingPool(DIALOGUE_TEMPLATES, rl, first)],
            ].map(([dyn, pool], k) => {
                vi.spyOn(Math, 'random').mockReturnValue(draw);
                const npc = { personality };
                const line = dyn(npc, rel, root);
                const p = pool(npc, rel, root);
                const picked = k === 0 ? p[npcGreetingPick(Math.random(), p.length)].text : referenceTemplatePick(p);
                vi.restoreAllMocks();
                return { line, picked };
            });
            expect(out[0], `draw ${i}: ${String(personality)} at ${String(rel)}`).toStrictEqual(out[1]);
        }
    });

    it('routes the template pick in startConversation through the live pick', () => {
        const src = NPCManager.prototype.startConversation?.toString() ?? '';
        expect(src).toContain('npcGreetingPick(Math.random(), greetingPool.length)');
    });
});

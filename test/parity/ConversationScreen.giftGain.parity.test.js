/**
 * Parity: ConversationScreen.giveSelectedGift relationship gain in the toast (#3074).
 * This is a method-level harness: the live and frozen methods are called with a stub
 * `this` (current NPC, NPC manager, dialogue setter, toast and choice restore), so no
 * DOM or three.js scene is built. The gain is rounded to one decimal in Rust
 * (giftGainRounded); JS keeps the sign prefix, the toast text and the gift call.
 * Seeded gifts (positive, negative, fractional, halves, NaN, strings, missing) must give
 * the same toast message and kind, and the same dialogue line.
 */
import { describe, it, expect, vi } from 'vitest';
vi.mock('../../src/js/helpers/NPCHelpers.js', () => ({ loadGiftReaction: async () => null }));
vi.mock('../../src/js/characters/ThreeCharacterRenderer.js', () => ({ ThreeCharacterRenderer: class {} }));
import { ConversationScreen as RefCS } from './reference/ConversationScreen.js';
import { ConversationScreen as LiveCS } from '../../src/js/game/dialogue/ConversationScreen.js';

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

const GAINS = [undefined, null, NaN, 0, -0.04, 0.05, 1.25, 2.25, -1.04, 3, 7.55, '2.25', 'x', 12.345];

async function gift(Cls, result) {
    const toasts = [];
    const lines = [];
    const fake = {
        currentNPC: { id: 'npc' },
        npcManager: () => ({ giveGift: () => result }),
        setDialogueText: t => lines.push(t),
        restoreChoices: () => {},
        game: { showToast: (msg, kind) => toasts.push([msg, kind]) }
    };
    await Cls.prototype.giveSelectedGift.call(fake, 'coffee');
    return { toasts, lines };
}

describe('ConversationScreen.giveSelectedGift gain parity', () => {
    it('shows the same gain toast as the original JS across seeded gifts', async () => {
        const r = prng(74);
        for (let i = 0; i < 300; i++) {
            const result = {
                success: true,
                liked: r() < 0.5,
                cost: Math.floor(r() * 50),
                relationshipGain: r() < 0.85 ? Math.round(r() * 2000 - 1000) / 100 : GAINS[Math.floor(r() * GAINS.length)]
            };
            expect(await gift(LiveCS, result)).toStrictEqual(await gift(RefCS, result));
        }
    });

    it('matches for a failed gift (no gain is shown)', async () => {
        const result = { success: false, message: 'Not today.' };
        expect(await gift(LiveCS, result)).toStrictEqual(await gift(RefCS, result));
    });
});

/**
 * Parity: gift gain rounding in NPCHelpers.handleNPCGift (item 12). The rounding now comes from
 * Rust/WASM (npcRoundGiftGain). The toast the live handleNPCGift shows must carry exactly the
 * frozen rounding, including half cases in both directions, and a seeded sweep of gains.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { handleNPCGift } from '../../src/js/helpers/NPCHelpers.js';
import { referenceRoundGain } from './reference/NPCGiftGain.js';

const GAINS = [0, 0.05, 0.15, 0.25, -0.25, 1.26, -1.26, 2, -0.04, 3.45, -3.45, 10];

function toastFor(gain) {
    const showToast = vi.fn();
    const game = {
        showToast,
        gameState: {
            npcManager: {
                giveGift: () => ({ success: true, liked: true, cost: 5, relationshipGain: gain }),
                getNPC: () => ({ id: 'n', name: 'N' }),
                getRelationship: () => 0,
            },
        },
    };
    handleNPCGift(game, 'n', 'coffee');
    return showToast.mock.calls[0][0];
}

describe('NPCHelpers gift gain rounding parity', () => {
    beforeEach(() => {
        document.body.innerHTML = '<div id="npc-dialogue-area"></div>';
    });

    it('the toast shows the frozen rounding for every edge gain', () => {
        for (const gain of GAINS) {
            const want = referenceRoundGain(gain);
            const sign = want >= 0 ? '+' : '';
            expect(toastFor(gain)).toContain(`Relationship ${sign}${want}`);
        }
    });

    it('the toast matches the frozen rounding over a seeded sweep of gains', () => {
        let a = 1212;
        for (let i = 0; i < 300; i++) {
            a = (a * 1103515245 + 12345) >>> 0;
            const gain = ((a >>> 3) % 4000) / 100 - 20;
            const want = referenceRoundGain(gain);
            const sign = want >= 0 ? '+' : '';
            expect(toastFor(gain)).toContain(`Relationship ${sign}${want}`);
        }
    });
});

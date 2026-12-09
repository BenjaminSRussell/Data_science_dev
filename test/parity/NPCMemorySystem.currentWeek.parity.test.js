/**
 * Parity: NPCMemorySystem.currentWeek (round 10). The week index now comes from Rust/WASM
 * (npcWeekIndex). The frozen pre-port body and the live method must agree on missing time
 * managers, zero, fractional, negative and NaN day counts, and on a seeded run of day counts.
 */
import { describe, it, expect } from 'vitest';
import { NPCMemorySystem } from '../../src/js/game/NPCMemorySystem.js';
import { referenceCurrentWeek } from './reference/NPCMemoryWeek.js';

const CASES = [{}, { timeManager: null }, { timeManager: {} },
    { timeManager: { totalDays: 0 } }, { timeManager: { totalDays: 6 } },
    { timeManager: { totalDays: 7 } }, { timeManager: { totalDays: 13.9 } },
    { timeManager: { totalDays: -1 } }, { timeManager: { totalDays: -8 } },
    { timeManager: { totalDays: NaN } }, { timeManager: { totalDays: '14' } },
    { timeManager: { totalDays: Infinity } }];

describe('NPCMemorySystem.currentWeek parity', () => {
    it('matches the frozen JS on fixed edge inputs', () => {
        for (const gameState of CASES) {
            const live = NPCMemorySystem.prototype.currentWeek.call({ gameState });
            const ref = referenceCurrentWeek(gameState);
            expect(Object.is(live, ref), `gameState=${JSON.stringify(gameState)}`).toBe(true);
        }
    });

    it('matches the frozen JS across a seeded run of day counts', () => {
        let a = 4242;
        for (let i = 0; i < 2000; i++) {
            a = (a * 1103515245 + 12345) >>> 0;
            const gameState = { timeManager: { totalDays: (a % 5000) / 3 } };
            expect(NPCMemorySystem.prototype.currentWeek.call({ gameState }))
                .toBe(referenceCurrentWeek(gameState));
        }
    });
});

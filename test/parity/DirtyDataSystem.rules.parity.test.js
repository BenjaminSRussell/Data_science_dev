/**
 * Parity: DirtyDataSystem rules (item 4). The caught test, the doubled penalty and the
 * reputation floor now come from Rust/WASM (dirtyDataIsCaught, dirtyDataCaughtReputationDelta,
 * dirtyDataReputationAfter). The frozen JS and the live performAction and applyConsequences must
 * agree on every risk, on rolls at and around the threshold, and on NaN and negative reputation.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { DirtyDataSystem } from '../../src/js/game/data/DirtyDataSystem.js';
import { referenceCaught, referenceCaughtDelta, referenceReputationAfter } from './reference/DirtyDataRules.js';

describe('DirtyDataSystem rules parity', () => {
    afterEach(() => vi.restoreAllMocks());

    it('performAction catches exactly when the frozen threshold says so, for every option', () => {
        const rolls = [0, 0.0999, 0.1, 0.2999, 0.3, 0.3001, 0.5, 0.6, 0.9999];
        const sys0 = new DirtyDataSystem({ money: 0, reputation: 100, timeManager: { totalDays: 1 } });
        for (const option of sys0.getDirtyOptions()) {
            for (const roll of rolls) {
                vi.spyOn(Math, 'random').mockReturnValue(roll);
                const sys = new DirtyDataSystem({ money: 0, reputation: 100, timeManager: { totalDays: 1 } });
                const result = sys.performAction(option.id);
                vi.restoreAllMocks();
                expect(result.caught).toBe(referenceCaught(roll, option.risk));
            }
        }
    });

    it('applyConsequences floors reputation at zero exactly as the frozen JS does', () => {
        const cases = [[0, -20], [5, -20], [50, -20], [100, 25], [NaN, 3], [10, NaN], [-4, 2]];
        for (const [current, delta] of cases) {
            const gs = { reputation: current };
            const sys = new DirtyDataSystem(gs);
            sys.applyConsequences({ reputation: delta });
            const expected = referenceReputationAfter(current, Number(delta) || 0);
            expect(Object.is(gs.reputation, expected), `current=${current} delta=${delta}`).toBe(true);
        }
    });

    it('a caught action doubles the reputation penalty as the frozen JS does', () => {
        for (const delta of [-10, -20, -25, 0, 7]) {
            expect(referenceCaughtDelta(delta)).toBe(delta * 2);
        }
        const gs = { reputation: 100, legalSystem: { addLegalIssue: () => {} } };
        vi.spyOn(Math, 'random').mockReturnValue(0);
        const sys = new DirtyDataSystem(gs);
        sys.performAction('sell_data');
        vi.restoreAllMocks();
        expect(gs.reputation).toBe(referenceReputationAfter(100, referenceCaughtDelta(-20)));
    });
});

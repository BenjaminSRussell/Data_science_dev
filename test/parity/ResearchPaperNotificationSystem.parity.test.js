/**
 * Parity: ResearchPaperNotificationSystem (port item 20). Phase reached, when a scheduled paper
 * is due and the read XP now come from Rust/WASM (research_notify.rs). The frozen pre-port
 * class and the live one must unlock the same papers on the same days, fill the same inbox and
 * award the same XP over seeded runs of days and storyline phases, with Date.now pinned.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { ResearchPaperNotificationSystem } from '../../src/js/game/research/ResearchPaperNotificationSystem.js';
import { ReferenceResearchPaperNotificationSystem } from './reference/ResearchPaperNotificationSystem.js';

function prng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a * 1103515245 + 12345) >>> 0;
        return a / 4294967296;
    };
}

const PHASES = ['pre_attention', 'attention_era', 'post_attention', 'unknown', null, undefined, ''];

describe('ResearchPaperNotificationSystem parity', () => {
    afterEach(() => vi.restoreAllMocks());

    it('agrees on phases reached and the read XP', () => {
        for (const c of PHASES) {
            for (const r of PHASES) {
                expect(ResearchPaperNotificationSystem.phaseReached(c, r)).toBe(ReferenceResearchPaperNotificationSystem.phaseReached(c, r));
            }
        }
        expect([ResearchPaperNotificationSystem.READ_XP, ResearchPaperNotificationSystem.BREAKTHROUGH_READ_XP])
            .toStrictEqual([ReferenceResearchPaperNotificationSystem.READ_XP, ReferenceResearchPaperNotificationSystem.BREAKTHROUGH_READ_XP]);
    });

    it('unlocks, lists and rewards the same papers over seeded runs', () => {
        vi.spyOn(Date, 'now').mockReturnValue(1_700_000_000_000);
        for (let i = 0; i < 300; i++) {
            const r = prng(20000 + i);
            const xpA = [], xpB = [];
            const mk = (log) => ({ timeManager: { totalDays: 0 }, aiTrainingStoryline: { currentPhase: null },
                characterStats: { addExperience: (s, x) => log.push([s, x]) } });
            const ga = mk(xpA), gb = mk(xpB);
            const live = new ResearchPaperNotificationSystem(ga);
            const ref = new ReferenceResearchPaperNotificationSystem(gb);
            let day = 0;
            for (let step = 0; step < 30; step++) {
                day += Math.floor(r() * 8) - 1;
                const odd = r() < 0.08 ? [NaN, undefined, '40', null, 0][Math.floor(r() * 5)] : day;
                const phase = PHASES[Math.floor(r() * PHASES.length)];
                for (const g of [ga, gb]) {
                    g.timeManager.totalDays = odd;
                    g.aiTrainingStoryline.currentPhase = phase;
                }
                live.checkForNewPapers();
                ref.checkForNewPapers();
                expect(live.getInbox(), `run ${i} step ${step}`).toStrictEqual(ref.getInbox());
                expect(live.getUnreadCount()).toBe(ref.getUnreadCount());
                if (live.inbox.length && r() < 0.5) {
                    const k = Math.floor(r() * live.inbox.length);
                    expect(live.markAsRead(live.inbox[k].id)).toStrictEqual(ref.markAsRead(ref.inbox[k].id));
                }
                expect(xpA).toStrictEqual(xpB);
                expect(live.getBreakthroughPapers().map(p => p.id)).toStrictEqual(ref.getBreakthroughPapers().map(p => p.id));
            }
        }
    });
});

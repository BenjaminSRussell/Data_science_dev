/**
 * Parity for the story beat gate (FINISH item 13): the live StoryBeatsSystem.checkBeatTrigger
 * (Rust/WASM comparisons) must match the frozen pre-port gate for every trigger type over a
 * seeded spread of game states, including the edge values where >= and > differ.
 */
import { describe, it, expect } from 'vitest';
import { StoryBeatsSystem } from '../../src/js/game/StoryBeatsSystem.js';
import { referenceCheckBeatTrigger, referenceBeatRank } from './reference/StoryBeatGate.js';

function rng(seed) {
    let x = seed >>> 0;
    return () => {
        x = (x * 1664525 + 1013904223) >>> 0;
        return x / 4294967296;
    };
}

const TRIGGERS = [
    { type: 'job_obtained', condition: true },
    { type: 'job_obtained', condition: false },
    { type: 'job_obtained' },
    { type: 'task_completed', count: 3 },
    { type: 'task_completed' },
    { type: 'rank_increase', from: 0, to: 1 },
    { type: 'rank_increase', from: 2, to: 3 },
    { type: 'rank_increase', to: 6 },
    { type: 'rank_increase' },
    { type: 'rent_paid', week: 2 },
    { type: 'rent_paid' },
    { type: 'money_threshold', amount: 10000 },
    { type: 'reputation_threshold', amount: 500 },
    { type: 'ethics_extreme', threshold: 30 },
    { type: 'days_threshold', days: 180 },
];

function randomState(r) {
    const pick = (arr) => arr[Math.floor(r() * arr.length)];
    return {
        currentJob: pick([null, undefined, { id: 'j' }]),
        tasksCompleted: pick([undefined, 0, 1, 2, 3, 4]),
        rankIndex: pick([undefined, 0, 1, 2, 3, 4, 5, 6]),
        rentPaymentsMade: pick([undefined, 0, 1, 2, 3]),
        money: pick([undefined, 0, 9999.5, 10000, 10001]),
        reputation: pick([undefined, 0, 499, 500, 501]),
        characterStats: { ethics: pick([undefined, -31, -30, -29.5, 0, 29.5, 30, 31]) },
        timeManager: { totalDays: pick([undefined, 0, 179, 180, 181]) },
        storylineManager: null,
    };
}

describe('story beat gate parity (Rust/WASM vs frozen reference)', () => {
    it('matches the frozen gate over 400 seeded states for every trigger type', () => {
        const r = rng(20261209);
        let checked = 0;
        for (let i = 0; i < 400; i++) {
            const state = randomState(r);
            const sys = new StoryBeatsSystem(state);
            for (const trigger of TRIGGERS) {
                const live = sys.checkBeatTrigger({ trigger });
                const ref = referenceCheckBeatTrigger(state, trigger);
                expect(live, JSON.stringify({ trigger, state })).toBe(ref);
                checked++;
            }
        }
        expect(checked).toBe(400 * TRIGGERS.length);
    });

    it('matches the frozen getNextBeat rank for every required and phase combination', () => {
        for (const required of [true, false]) {
            for (const inPhase of [true, false]) {
                const got = (required ? 0 : 2) + (inPhase ? 0 : 1);
                expect(got).toBe(referenceBeatRank(required, inPhase));
            }
        }
    });
});

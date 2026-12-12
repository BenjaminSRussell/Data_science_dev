/**
 * Parity: EnvironmentManager time-of-day band, weighted weather pick and daily
 * office-event roll. The frozen reference is the original JS; the live module
 * makes the same selections through Rust (environmentTimeSlot,
 * environmentWeightedIndex, environmentEventPasses, environmentEventIndex).
 * Math.random is pinned to the same seeded sequence for both runs. DOM styling
 * and event presentation are stubbed identically on both sides.
 */
import { describe, it, expect, vi } from 'vitest';
import { EnvironmentManager as RefEnv } from './reference/EnvironmentManager.js';
import { EnvironmentManager as LiveEnv } from '../../src/js/game/EnvironmentManager.js';
import { TIME_OF_DAY, WEATHER_EFFECTS, OFFICE_EVENTS } from '../../src/js/data/locations.js';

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

function stub(env) {
    env.applyWeatherStyles = () => {};
    env.applyTimeOfDayStyles = () => {};
    env.dismissActiveEvent = () => {};
    env.triggerRandomEvent = (event) => ({ result: true, event });
    return env;
}

describe('EnvironmentManager selection parity', () => {
    it('weather pick matches the original JS across 400 seeds, 6 draws each', () => {
        for (let seed = 1; seed <= 400; seed++) {
            const ref = stub(new RefEnv({}));
            const live = stub(new LiveEnv({}));
            const refRandom = prng(seed);
            const liveRandom = prng(seed);
            const spyRef = vi.spyOn(Math, 'random').mockImplementation(refRandom);
            const expected = [];
            try {
                for (let k = 0; k < 6; k++) expected.push(ref.updateWeather());
            } finally {
                spyRef.mockRestore();
            }
            const spyLive = vi.spyOn(Math, 'random').mockImplementation(liveRandom);
            const actual = [];
            try {
                for (let k = 0; k < 6; k++) actual.push(live.updateWeather());
            } finally {
                spyLive.mockRestore();
            }
            expect(actual, `seed ${seed}`).toStrictEqual(expected);
            expect(WEATHER_EFFECTS).toContain(actual[actual.length - 1]);
        }
    });

    it('time-of-day band matches the original JS for every hour from every starting band', () => {
        for (let hour = 0; hour < 24; hour++) {
            for (let start = -1; start < TIME_OF_DAY.length; start++) {
                const ref = stub(new RefEnv({}));
                const live = stub(new LiveEnv({}));
                for (const env of [ref, live]) {
                    env.getGameHour = () => hour;
                    env.currentTimeOfDay = start < 0 ? null : TIME_OF_DAY[start];
                }
                expect(live.updateTimeOfDay(), `hour ${hour} start ${start}`).toBe(ref.updateTimeOfDay());
                expect(live.currentTimeOfDay).toBe(ref.currentTimeOfDay);
            }
        }
    });

    it('daily office event roll matches the original JS across 400 seeds', () => {
        for (let seed = 1; seed <= 400; seed++) {
            const ref = stub(new RefEnv({}));
            const live = stub(new LiveEnv({}));
            const expected = ref.rollDailyEvent(prng(seed));
            const actual = live.rollDailyEvent(prng(seed));
            expect(actual, `seed ${seed}`).toStrictEqual(expected);
            if (actual !== null) expect(OFFICE_EVENTS).toContain(actual.event);
        }
    });
});

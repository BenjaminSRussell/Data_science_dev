import { describe, it, expect, beforeEach } from 'vitest';
import { EventSystem } from '../../src/js/game/events/EventSystem.js';
import { GameState } from '../../src/js/game/GameState.js';

describe('EventSystem', () => {
    let eventSystem;
    let gameState;

    const setDay = (day, totalDays = day) => {
        gameState.timeManager = { day, month: 0, year: 1, totalDays };
    };

    beforeEach(() => {
        gameState = new GameState();
        setDay(1);
        eventSystem = new EventSystem(gameState);
        eventSystem.upcomingEvents = [
            { id: 'event1', name: 'Event 1', day: 1 },
            { id: 'event2', name: 'Event 2' },
            { id: 'networkingEvent', name: 'Networking Event', day: 15 }
        ];
    });

    describe('triggerEvent(eventId)', () => {
        it('should trigger a known event and record it as active', () => {
            eventSystem.triggerEvent('event1');
            expect(eventSystem.activeEvents.map(e => e.id)).toEqual(['event1']);
        });

        it('should do nothing for an unknown event', () => {
            expect(eventSystem.triggerEvent('unknownEvent')).toBeNull();
            expect(eventSystem.activeEvents).toHaveLength(0);
        });
    });

    describe('triggering the same event twice in one day', () => {
        it('should only trigger it once', () => {
            eventSystem.triggerEvent('event1');
            expect(eventSystem.triggerEvent('event1')).toBeNull();
            expect(eventSystem.activeEvents).toHaveLength(1);
        });

        it('should trigger it again on a later day', () => {
            eventSystem.triggerEvent('event1');
            setDay(2, 2);
            eventSystem.triggerEvent('event1');
            expect(eventSystem.activeEvents.filter(e => e.id === 'event1')).toHaveLength(2);
        });
    });

    describe('checkTodayEvents() day matching', () => {
        it('returns nothing when there is no time manager', () => {
            gameState.timeManager = undefined;
            expect(eventSystem.checkTodayEvents()).toEqual([]);
        });

        it('matches events with no day constraint on any day', () => {
            setDay(10);
            expect(eventSystem.checkTodayEvents().map(e => e.id)).toEqual(['event2']);
        });

        it('matches day-constrained events only on their exact day', () => {
            setDay(1);
            expect(eventSystem.checkTodayEvents().map(e => e.id)).toEqual(['event1', 'event2']);

            setDay(15, 15);
            expect(eventSystem.checkTodayEvents().map(e => e.id)).toEqual(['event2', 'networkingEvent']);
        });
    });
});

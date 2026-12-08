/**
 * EnvironmentManager - Handles dynamic backgrounds, locations, and visual effects
 */

import { OFFICE_LOCATIONS, TIME_OF_DAY, WEATHER_EFFECTS, OFFICE_EVENTS, DESK_ITEMS } from '../data/locations.js';
import { slotStartHour } from './TimeManager.js';
import { environmentTimeSlot, environmentWeightedIndex, environmentEventPasses, environmentEventIndex, environmentEnergyAfterBoost } from '../wasm/core.js';

export class EnvironmentManager {
    static DAILY_EVENT_CHANCE = 0.25;
    static EVENT_ENERGY = 10;
    static EVENT_FOCUS_XP = 10;
    static EVENT_REP = 5;
    static EVENT_BONUS_MULTIPLIER = 1.25;

    constructor(gameState) {
        this.gameState = gameState;
        this.currentLocation = null;
        this.currentTimeOfDay = null;
        this.currentWeather = null;
        this.activeEvent = null;
        this.eventTimeout = null;
        this.timeUpdateInterval = null;
        // The first location sync after construction/load is not an unlock (#1182)
        this.hasInitialized = false;
    }

    /**
     * Initialize environment based on current game state
     */
    init() {
        try {
            this.updateLocation();
            this.updateTimeOfDay();
            this.updateWeather();
            // DISABLED: Auto-progression removed - game requires manual button clicks
            // this.startEventTimer();
            // Office events still fire on the manual new_day beat: rollDailyEvent()
            // calls triggerRandomEvent() (#2433).

            // DISABLED: Automatic time updates - game should not auto-progress
            // User must manually advance time
            // this.timeUpdateInterval = setInterval(() => {
            //     this.updateTimeOfDay();
            // }, 60000);
        } catch (error) {
            console.error('EnvironmentManager init failed:', error);
        }
    }

    /**
     * Highest office the rank has unlocked. Hidden decorative entries are
     * never picked by rank (#74).
     * @param {number} rankIndex
     */
    static locationForRank(rankIndex = 0) {
        let best = OFFICE_LOCATIONS[0];
        for (const location of OFFICE_LOCATIONS) {
            if (location.hidden) continue;
            if ((rankIndex || 0) >= location.rankRequired && location.rankRequired >= best.rankRequired) {
                best = location;
            }
        }
        return best;
    }

    /**
     * Update office location based on rank
     * @param {string} [locationId] - force a specific office (dev tools, #2177)
     * @returns {Object|null} the current location, or null for an unknown id
     */
    updateLocation(locationId) {
        let newLocation;
        if (locationId !== undefined && locationId !== null) {
            newLocation = OFFICE_LOCATIONS.find(l => l.id === locationId);
            if (!newLocation) return null;
        } else {
            newLocation = EnvironmentManager.locationForRank(this.gameState.rankIndex);
        }

        const isFirstSync = !this.hasInitialized;
        this.hasInitialized = true;

        if (this.currentLocation?.id !== newLocation.id) {
            const previous = this.currentLocation;
            this.currentLocation = newLocation;
            this.applyLocationStyles();

            // Only a real promotion counts as an unlock: not the first sync
            // after loading a save, and not a forced dev-tool switch (#1182)
            const promoted = !isFirstSync && !locationId &&
                (newLocation.rankRequired > (previous?.rankRequired ?? -1));
            if (promoted && this.gameState.tasksCompleted > 0) {
                this.showLocationUnlock(newLocation);
            }
        }

        // Desk decorations follow tasksCompleted, not the office id (#2315)
        this.renderDeskItems();

        return this.currentLocation;
    }

    /**
     * Desk decorations earned so far. `unlockedAfter` is a tasksCompleted
     * threshold; order matches DESK_ITEMS so the strip doesn't reshuffle (#2315).
     * @param {number} tasksCompleted
     * @returns {Array}
     */
    static unlockedDeskItems(tasksCompleted = 0) {
        const done = Number(tasksCompleted) || 0;
        return DESK_ITEMS.filter(item => done >= (Number(item.unlockedAfter) || 0));
    }

    /**
     * Paint unlocked DESK_ITEMS into the top bar. Icons are text, never HTML.
     * @returns {Array} the items now shown
     */
    renderDeskItems() {
        if (typeof document === 'undefined' || !document.body) return [];
        const items = EnvironmentManager.unlockedDeskItems(this.gameState?.tasksCompleted);

        let strip = document.getElementById('desk-collectibles');
        if (!strip) {
            strip = document.createElement('div');
            strip.id = 'desk-collectibles';
            strip.className = 'desk-collectibles';
            strip.setAttribute('role', 'list');
            strip.setAttribute('aria-label', 'Desk decorations');
            const host = document.querySelector('.top-bar-left') || document.body;
            host.appendChild(strip);
        }

        strip.replaceChildren();
        for (const item of items) {
            const el = document.createElement('span');
            el.className = 'desk-collectible';
            el.setAttribute('role', 'listitem');
            el.setAttribute('data-item-id', item.id);
            el.title = item.name;
            el.setAttribute('aria-label', item.name);
            el.textContent = item.icon || '';
            strip.appendChild(el);
        }
        return items;
    }

    /**
     * Refresh the desk strip. When `announce` is set and the strip was already
     * on screen, newly crossed thresholds toast once (not the free starter
     * item, and not a save load that paints the strip for the first time).
     * @param {{announce?: boolean}} [options]
     * @returns {Array}
     */
    syncDeskItems({ announce = false } = {}) {
        const strip = typeof document !== 'undefined' ? document.getElementById('desk-collectibles') : null;
        const had = new Set(
            strip ? [...strip.querySelectorAll('[data-item-id]')].map(el => el.getAttribute('data-item-id')) : []
        );
        const items = this.renderDeskItems();
        if (!announce || !strip) return items;
        for (const item of items) {
            if (had.has(item.id) || !(Number(item.unlockedAfter) > 0)) continue;
            const message = `Desk decoration unlocked: ${item.name}`;
            if (typeof window !== 'undefined' && window.game?.showToast) {
                window.game.showToast(message, 'success');
            }
        }
        return items;
    }

    /**
     * Apply location-specific styles
     */
    applyLocationStyles() {
        // Everything below styles document.body, so only the location
        // matters; #game-container being absent is no reason to skip (#1186)
        if (!this.currentLocation || typeof document === 'undefined' || !document.body) return;

        // Apply background. ScreenThemeManager composes this with the screen
        // gradient so the two don't overwrite each other (#1731)
        document.body.style.background = this.getBackground() || this.currentLocation.background;
        document.body.style.backgroundAttachment = 'fixed';

        // Update location indicator
        this.updateLocationIndicator();

        // Add floating elements
        this.createFloatingElements();
    }

    /**
     * Office background layered over an optional screen gradient (#1731)
     * @param {string} [gradient]
     */
    getBackground(gradient) {
        const bg = this.currentLocation?.background;
        if (!bg) return gradient || '';
        if (!gradient) return bg;
        // url() images go on top, sized to cover; the gradient shows behind
        return /^url\(/.test(bg) ? `${bg} center / cover no-repeat, ${gradient}` : bg;
    }

    /**
     * Update location name in UI
     */
    updateLocationIndicator() {
        let indicator = document.getElementById('location-indicator');

        if (!indicator) {
            indicator = document.createElement('div');
            indicator.id = 'location-indicator';
            indicator.className = 'location-indicator';
            document.querySelector('.top-bar-left')?.appendChild(indicator);
        }

        indicator.innerHTML = `
            <span class="location-icon">${this.currentLocation.ambiance}</span>
            <span class="location-name">${this.currentLocation.name}</span>
        `;
    }

    /**
     * Create floating background elements
     */
    createFloatingElements() {
        // Remove existing floating elements
        document.querySelectorAll('.env-floating-element').forEach(el => el.remove());

        const container = document.body;
        const elements = this.currentLocation.elements;

        elements.forEach((element, index) => {
            const el = document.createElement('div');
            el.className = 'env-floating-element';
            el.textContent = element;
            el.style.cssText = `
                position: fixed;
                font-size: ${2 + Math.random() * 2}rem;
                opacity: 0.08;
                pointer-events: none;
                z-index: 0;
                animation: envFloat ${15 + Math.random() * 10}s ease-in-out infinite;
                animation-delay: ${-index * 3}s;
                left: ${10 + Math.random() * 80}%;
                top: ${10 + Math.random() * 80}%;
            `;
            container.appendChild(el);
        });
    }

    /**
     * Hour of the in-game day: the start of the current TimeManager slot
     * (6, 9, 12, 15, 18, 21). Falls back to the real clock only when there
     * is no TimeManager (#921).
     */
    getGameHour() {
        const tm = this.gameState?.timeManager;
        if (tm && Number.isFinite(tm.timeSlot)) {
            return slotStartHour(tm.timeSlot);
        }
        return new Date().getHours();
    }

    /**
     * Update time of day from the in-game clock (#921)
     */
    updateTimeOfDay() {
        const hour = this.getGameHour();

        // Rust: environmentTimeSlot finds the first band that includes the hour
        const index = environmentTimeSlot({ hour: Number(hour), slots: TIME_OF_DAY.map(time => time.hours) });
        if (index !== null) {
            const time = TIME_OF_DAY[index];
            if (this.currentTimeOfDay?.id !== time.id) {
                this.currentTimeOfDay = time;
                this.applyTimeOfDayStyles();
            }
        }

        return this.currentTimeOfDay;
    }

    /**
     * Apply time-of-day overlay
     */
    applyTimeOfDayStyles() {
        let overlay = document.getElementById('time-overlay');

        if (!overlay) {
            overlay = document.createElement('div');
            overlay.id = 'time-overlay';
            overlay.style.cssText = `
                position: fixed;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                pointer-events: none;
                z-index: 0;
                transition: background-color 2s ease;
            `;
            document.body.appendChild(overlay);
        }

        if (this.currentTimeOfDay) {
            overlay.style.backgroundColor = this.currentTimeOfDay.overlay;
        }

        // Update greeting if on game screen
        this.updateGreeting();
    }

    /**
     * Update boss greeting based on time
     */
    updateGreeting() {
        const dialogueEl = document.getElementById('boss-dialogue');
        if (dialogueEl && this.gameState.currentTask === null && this.currentTimeOfDay) {
            // Only update if no active task
            const p = dialogueEl.querySelector('p');
            if (p) {
                p.textContent = this.currentTimeOfDay.greeting;
            }
        }
    }

    /**
     * Pick random weather
     */
    updateWeather() {
        // Rust: environmentWeightedIndex scales the roll by the total weight and
        // picks the first entry the remaining roll falls into
        const index = environmentWeightedIndex({
            weights: WEATHER_EFFECTS.map(w => w.weight),
            unitRoll: Math.random()
        });
        if (index !== null) {
            this.currentWeather = WEATHER_EFFECTS[index];
            this.applyWeatherStyles();
        }

        return this.currentWeather;
    }

    /**
     * Apply weather visual effects
     */
    applyWeatherStyles() {
        // Remove existing weather effects
        document.querySelectorAll('.weather-effect').forEach(el => el.remove());

        // Rain and snow effects disabled per user request
        // if (this.currentWeather.id === 'rainy') {
        //     this.createRainEffect();
        // } else if (this.currentWeather.id === 'snowy') {
        //     this.createSnowEffect();
        // }

        // Update weather indicator
        let indicator = document.getElementById('weather-indicator');
        if (!indicator) {
            indicator = document.createElement('span');
            indicator.id = 'weather-indicator';
            indicator.style.cssText = 'margin-left: 8px; font-size: 1rem;';
            document.querySelector('.top-bar-left')?.appendChild(indicator);
        }
        if (this.currentWeather) {
            indicator.textContent = this.currentWeather.icon;
        }
    }

    /**
     * Create rain animation
     */
    createRainEffect() {
        const container = document.createElement('div');
        container.className = 'weather-effect rain-container';
        container.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            pointer-events: none;
            z-index: 1;
            overflow: hidden;
        `;

        for (let i = 0; i < 50; i++) {
            const drop = document.createElement('div');
            drop.className = 'rain-drop';
            drop.style.cssText = `
                position: absolute;
                width: 2px;
                height: ${10 + Math.random() * 20}px;
                background: linear-gradient(transparent, rgba(100, 150, 255, 0.3));
                left: ${Math.random() * 100}%;
                top: -20px;
                animation: rainFall ${0.5 + Math.random() * 0.5}s linear infinite;
                animation-delay: ${Math.random() * 2}s;
            `;
            container.appendChild(drop);
        }

        document.body.appendChild(container);
    }

    /**
     * Create snow animation
     */
    createSnowEffect() {
        const container = document.createElement('div');
        container.className = 'weather-effect snow-container';
        container.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            pointer-events: none;
            z-index: 1;
            overflow: hidden;
        `;

        for (let i = 0; i < 30; i++) {
            const flake = document.createElement('div');
            flake.textContent = '❄';
            flake.style.cssText = `
                position: absolute;
                color: rgba(255, 255, 255, 0.6);
                font-size: ${8 + Math.random() * 12}px;
                left: ${Math.random() * 100}%;
                top: -20px;
                animation: snowFall ${3 + Math.random() * 4}s linear infinite;
                animation-delay: ${Math.random() * 5}s;
            `;
            container.appendChild(flake);
        }

        document.body.appendChild(container);
    }

    /**
     * Start random event timer
     */
    startEventTimer() {
        // Random event every 2-5 minutes
        const triggerEvent = () => {
            if (Math.random() < 0.3) { // 30% chance
                this.triggerRandomEvent();
            }

            // Schedule next check
            const delay = 120000 + Math.random() * 180000; // 2-5 minutes
            this.eventTimeout = setTimeout(triggerEvent, delay);
        };

        // First event after 1 minute
        this.eventTimeout = setTimeout(triggerEvent, 60000);
    }

    /**
     * Apply an office event's `effect` to the game (#2434). Returns a short
     * description of what changed, or null for an unknown effect.
     *   mood_boost    +10 energy (capped at max)
     *   time_pressure +10 focus XP
     *   rep_boost     +5 reputation (+2 before any chart has been delivered)
     *   bonus_reward  the next submitted chart pays x1.25
     */
    applyEventEffect(event) {
        const gs = this.gameState;
        if (!gs || !event) return null;
        switch (event.effect) {
            case 'mood_boost': {
                const tm = gs.timeManager;
                if (!tm) return null;
                const max = Number(tm.maxEnergy) || 100;
                tm.energy = environmentEnergyAfterBoost(Number(tm.energy) || 0, max, EnvironmentManager.EVENT_ENERGY);
                return `+${EnvironmentManager.EVENT_ENERGY} energy`;
            }
            case 'time_pressure':
                gs.characterStats?.addExperience?.('focus', EnvironmentManager.EVENT_FOCUS_XP);
                return `+${EnvironmentManager.EVENT_FOCUS_XP} focus XP`;
            case 'rep_boost': {
                const gain = (gs.tasksCompleted || 0) > 0 ? EnvironmentManager.EVENT_REP : 2;
                gs.reputation = (Number(gs.reputation) || 0) + gain;
                return `+${gain} reputation`;
            }
            case 'bonus_reward':
                gs.officeEventBonus = EnvironmentManager.EVENT_BONUS_MULTIPLIER;
                return `next chart pays x${EnvironmentManager.EVENT_BONUS_MULTIPLIER}`;
            default:
                return null;
        }
    }

    /**
     * Turn-based office event for the start of a day: the real-time event
     * timer is off (no auto-progression), so new_day rolls instead (#2434)
     * and that roll is what calls triggerRandomEvent() (#2433).
     * @param {() => number} [rand]
     * @returns {{event: object, result: string}|null}
     */
    rollDailyEvent(rand = Math.random) {
        // Rust: environmentEventPasses and environmentEventIndex. The two draws
        // stay in order, and the second only happens when the first passes.
        const passes = environmentEventPasses({ roll: rand(), chance: EnvironmentManager.DAILY_EVENT_CHANCE });
        if (!passes) return null;
        const index = environmentEventIndex({ roll: rand(), count: OFFICE_EVENTS.length });
        const event = OFFICE_EVENTS[index] || OFFICE_EVENTS[0];
        // A new morning replaces an event still on the board, so the
        // active-event guard inside triggerRandomEvent cannot swallow the roll.
        this.dismissActiveEvent();
        const presented = this.triggerRandomEvent(event);
        if (!presented?.result) {
            this.dismissActiveEvent();
            return null;
        }
        return presented;
    }

    /**
     * Drop the current office event and cancel its real-time expiry.
     */
    dismissActiveEvent() {
        this.activeEvent = null;
        if (this.eventTimeout) {
            clearTimeout(this.eventTimeout);
            this.eventTimeout = null;
        }
    }

    /**
     * Trigger an office event. Pass a pre-selected event (the daily roll)
     * or omit it to pick one. No-ops while an event is already active.
     * @param {object} [preset]
     * @returns {{event: object, result: string|null}|null}
     */
    triggerRandomEvent(preset) {
        if (this.activeEvent) return null;

        const event = preset || OFFICE_EVENTS[Math.floor(Math.random() * OFFICE_EVENTS.length)];
        if (!event) return null;
        this.activeEvent = event;
        const result = this.applyEventEffect(event);

        // Show event notification
        this.showEventNotification(event);

        // Clear after duration. Only this timer may null eventTimeout:
        // startEventTimer overwrites the field with its own schedule.
        const timer = setTimeout(() => {
            if (this.activeEvent === event) this.activeEvent = null;
            if (this.eventTimeout === timer) this.eventTimeout = null;
        }, event.duration);
        this.eventTimeout = timer;
        return { event, result };
    }

    /**
     * Show event notification
     */
    showEventNotification(event) {
        const notification = document.createElement('div');
        notification.className = 'event-notification animate-slide-in-right';
        notification.innerHTML = `
            <span class="event-icon">${event.icon}</span>
            <div class="event-content">
                <strong>${event.name}</strong>
                <p>${event.description}</p>
            </div>
        `;
        notification.style.cssText = `
            position: fixed;
            top: 80px;
            right: 20px;
            background: var(--glass-bg);
            backdrop-filter: blur(12px);
            border: 1px solid var(--glass-border);
            border-radius: 12px;
            padding: 16px 20px;
            display: flex;
            align-items: center;
            gap: 12px;
            z-index: 200;
            box-shadow: 0 8px 32px rgba(0,0,0,0.4);
        `;

        document.body.appendChild(notification);

        setTimeout(() => {
            notification.style.animation = 'slideOutRight 0.3s ease forwards';
            setTimeout(() => notification.remove(), 300);
        }, 4000);
    }

    /**
     * Show location unlock message
     */
    showLocationUnlock(location) {
        // Similar to event notification but more celebratory
        // Each location has its own unlockMessage; the generic line is only a fallback (#2176)
        const message = location?.unlockMessage || `New Location Unlocked: ${location?.name}!`;
        if (window.game?.showToast) {
            window.game.showToast(message, 'success');
        }
        return message;
    }

    /**
     * Get current environment state
     */
    getState() {
        return {
            location: this.currentLocation,
            timeOfDay: this.currentTimeOfDay,
            weather: this.currentWeather,
            activeEvent: this.activeEvent
        };
    }

    /**
     * Cleanup
     */
    destroy() {
        if (this.eventTimeout) {
            clearTimeout(this.eventTimeout);
        }
        if (this.timeUpdateInterval) {
            clearInterval(this.timeUpdateInterval);
        }
        document.querySelectorAll('.env-floating-element, .weather-effect, #desk-collectibles').forEach(el => el.remove());
    }
}

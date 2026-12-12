/**
 * Time System - Day/night cycle and time slot management
 * Each day has 6 time slots, activities consume time
 * The calendar step, energy rules and save-load validation run in Rust
 * (crates/ds-core/src/time.rs); this file keeps the slot loop, sleep, the
 * event objects and the date strings.
 */
import { timeRemainingSlots } from '../wasm/core.js';
import {
    timeAdvanceDay, timeUseEnergy, timeRestoreEnergy, timeDrainEnergy,
    timeHasEnergy, timeActionStatus, timeLoad,
    dayPhaseForSlot as wasmDayPhaseForSlot
} from '../wasm/core.js';

// Time slot definitions
export const TIME_SLOTS = [
    { id: 'early_morning', name: 'Early Morning', icon: '', hours: '6:00 - 9:00', index: 0 },
    { id: 'late_morning', name: 'Late Morning', icon: '', hours: '9:00 - 12:00', index: 1 },
    { id: 'afternoon', name: 'Afternoon', icon: '', hours: '12:00 - 15:00', index: 2 },
    { id: 'late_afternoon', name: 'Late Afternoon', icon: '', hours: '15:00 - 18:00', index: 3 },
    { id: 'evening', name: 'Evening', icon: '', hours: '18:00 - 21:00', index: 4 },
    { id: 'night', name: 'Night', icon: '', hours: '21:00 - 00:00', index: 5 }
];

// One shared answer to "what part of the day is it" (#924). Every
// time-of-day consumer derives from TimeManager.timeSlot through these.
export const DAY_PHASES = ['morning', 'afternoon', 'evening', 'night'];

/** In-game hour a slot starts at: 6, 9, 12, 15, 18, 21 */
export function slotStartHour(slot) {
    return (6 + Number(slot) * 3) % 24;
}

/** Four-phase bucket for a slot: 0-1 morning, 2-3 afternoon, 4 evening, 5 night */
export function dayPhaseForSlot(slot) {
    // Rust: day_phase::day_phase_for_slot (non-finite slot gives null)
    return wasmDayPhaseForSlot(Number(slot));
}

// Number of time slots in a day — derived from TIME_SLOTS so it is defined once (#2174)
export const SLOTS_PER_DAY = TIME_SLOTS.length;

// The game calendar uses 30-day months (see advanceDay)
export const DAYS_PER_MONTH = 30;

// Days of the week
export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

// Months
export const MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
];

/**
 * TimeManager class - handles game time progression
 */
export class TimeManager {
    constructor() {
        // Start at Day 1, Monday, January, Year 1
        this.day = 1;           // Day of month (1-30)
        this.dayOfWeek = 0;     // 0 = Monday
        this.month = 0;         // 0 = January
        this.year = 1;
        this.timeSlot = 0;      // Current time slot (0-5)

        // Track total days played
        this.totalDays = 1;

        // Energy system
        this.energy = 100;
        this.maxEnergy = 100;
    }

    /**
     * Get current time slot info
     */
    getCurrentSlot() {
        return TIME_SLOTS[this.timeSlot];
    }

    /**
     * Get formatted date string
     */
    getDateString() {
        return `${DAYS[this.dayOfWeek]}, ${MONTHS[this.month]} ${this.day}, Year ${this.year}`;
    }

    /**
     * Get short date
     */
    getShortDate() {
        return `${MONTHS[this.month].slice(0, 3)} ${this.day}, Y${this.year}`;
    }

    /**
     * Get time of day
     */
    getTimeOfDay() {
        return TIME_SLOTS[this.timeSlot].name;
    }

    /** Coarse phase (morning/afternoon/evening/night) of the current slot (#924) */
    getDayPhase() {
        return dayPhaseForSlot(this.timeSlot);
    }

    /**
     * Check if it's a weekend
     */
    isWeekend() {
        return this.dayOfWeek >= 5; // Saturday or Sunday
    }

    /**
     * Get remaining time slots today
     */
    getRemainingSlots() {
        return timeRemainingSlots(this.timeSlot);
    }

    /**
     * Advance time by N slots
     */
    advanceTime(slots = 1) {
        const events = [];

        for (let i = 0; i < slots; i++) {
            this.timeSlot++;

            // Check for day change
            if (this.timeSlot >= SLOTS_PER_DAY) {
                this.timeSlot = 0;
                events.push(...this.advanceDay());
            }
        }

        return events;
    }

    /**
     * Advance to next day
     */
    advanceDay() {
        const events = [];
        // Same week numbering as every other system: floor(totalDays / 7) (#1463)
        const step = timeAdvanceDay(this.calendar());
        const c = step.calendar;
        this.day = c.day;
        this.dayOfWeek = c.dayOfWeek;
        this.month = c.month;
        this.year = c.year;
        this.totalDays = c.totalDays;
        // Restore energy on new day (Rust: min(maxEnergy, energy + 50))
        this.energy = c.energy;

        // A month change (30 days per month) comes first, and a year change inside it
        if (step.monthRolled) {
            if (step.yearRolled) events.push({ type: 'new_year', data: { year: this.year } });
            events.push({ type: 'new_month', data: { month: MONTHS[this.month] } });
        }

        events.push({ type: 'new_day', data: { day: this.totalDays } });

        // New week on Monday
        if (step.newWeek != null) events.push({ type: 'new_week', data: { week: step.newWeek } });

        return events;
    }

    /**
     * Advance to next month (kept for direct callers; advanceDay() uses the
     * Rust calendar step, and the parity suite covers both paths)
     */
    advanceMonth() {
        const events = [];

        this.month++;

        // Check for year change
        if (this.month >= 12) {
            this.month = 0;
            events.push(...this.advanceYear());
        }

        events.push({ type: 'new_month', data: { month: MONTHS[this.month] } });

        return events;
    }

    /**
     * Advance to next year
     */
    advanceYear() {
        this.year++;

        return [{ type: 'new_year', data: { year: this.year } }];
    }

    /** The calendar and energy fields the Rust rules read, as numbers. */
    calendar() {
        return {
            timeSlot: Number(this.timeSlot),
            day: Number(this.day),
            dayOfWeek: Number(this.dayOfWeek),
            month: Number(this.month),
            year: Number(this.year),
            totalDays: Number(this.totalDays),
            energy: Number(this.energy),
            maxEnergy: Number(this.maxEnergy)
        };
    }

    /**
     * Skip to next day (rest/sleep)
     */
    sleep() {
        const slotsToAdvance = this.getRemainingSlots();
        this.timeSlot = SLOTS_PER_DAY - 1; // Set to night
        const events = this.advanceTime(1); // Advance to next day

        // Full energy restore from sleeping
        this.energy = this.maxEnergy;

        return { slotsSkipped: slotsToAdvance, events };
    }

    /**
     * Use energy
     */
    useEnergy(amount) {
        // Negative costs (e.g. Meditation's energyCost: -10) restore energy,
        // but never past maxEnergy (#1460). Rust: timeUseEnergy.
        const r = timeUseEnergy(Number(this.energy), Number(this.maxEnergy), Number(amount));
        if (r.status === 'invalid') return { success: false, reason: 'Invalid energy amount' };
        if (r.status === 'short') return { success: false, reason: 'Not enough energy' };
        this.energy = r.energy;
        return { success: true, remaining: this.energy };
    }

    /**
     * Whether the player has at least `amount` energy (#1458)
     */
    hasEnergy(amount = 0) {
        return timeHasEnergy(Number(this.energy), Number(amount));
    }

    /**
     * Forced energy loss (sickness, events). Unlike useEnergy it always applies,
     * but energy is floored at 0 so it can never go negative (#160, #1727).
     * @returns {number} energy actually lost
     */
    drainEnergy(amount) {
        const r = timeDrainEnergy(Number(this.energy), Number(amount));
        this.energy = r.energy;
        return r.lost;
    }

    /**
     * Restore energy (eating, coffee, etc.)
     */
    restoreEnergy(amount) {
        this.energy = timeRestoreEnergy(Number(this.energy), Number(this.maxEnergy), Number(amount));
        return this.energy;
    }

    /**
     * Set max energy (from stats)
     */
    setMaxEnergy(max) {
        this.maxEnergy = max;
        this.energy = Math.min(this.energy, max);
    }

    /**
     * Get energy percentage
     */
    getEnergyPercent() {
        return (this.energy / this.maxEnergy) * 100;
    }

    /**
     * Check if can perform action requiring time/energy
     */
    canPerformAction(timeSlots, energyCost) {
        // Activities longer than a full day are multi-day commitments that roll
        // over into following days; only same-day activities must fit in
        // the remaining slots (#2174)
        const s = timeActionStatus(this.getRemainingSlots(), Number(timeSlots), Number(this.energy), Number(energyCost));
        if (s === 'time') return { can: false, reason: 'Not enough time today' };
        if (s === 'energy') return { can: false, reason: 'Not enough energy' };
        return { can: true };
    }

    /**
     * Serialize for saving
     */
    toJSON() {
        return {
            day: this.day,
            dayOfWeek: this.dayOfWeek,
            month: this.month,
            year: this.year,
            timeSlot: this.timeSlot,
            totalDays: this.totalDays,
            energy: this.energy,
            maxEnergy: this.maxEnergy
        };
    }

    /**
     * Load from saved data
     */
    fromJSON(data) {
        if (!data || typeof data !== 'object') return;
        // Validate every field before trusting it — a corrupted save must not
        // soft-lock the player with an out-of-range slot or day (#1461)
        // Rust: timeLoad clamps each field (fallback when not finite)
        const c = timeLoad({
            timeSlot: Number(data.timeSlot),
            day: Number(data.day),
            dayOfWeek: Number(data.dayOfWeek),
            month: Number(data.month),
            year: Number(data.year),
            totalDays: Number(data.totalDays),
            maxEnergy: Number(data.maxEnergy),
            energy: Number(data.energy)
        });
        this.timeSlot = c.timeSlot;
        this.day = c.day;
        this.dayOfWeek = c.dayOfWeek;
        this.month = c.month;
        this.year = c.year;
        this.totalDays = c.totalDays;
        this.maxEnergy = c.maxEnergy;
        this.energy = c.energy;
    }
}

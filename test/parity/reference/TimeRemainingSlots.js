/**
 * Frozen pre-port copy of TimeManager.getRemainingSlots (playtest round 12 parity reference).
 */
export function referenceRemainingSlots(slotsPerDay, timeSlot) {
    return Math.max(0, slotsPerDay - timeSlot);
}

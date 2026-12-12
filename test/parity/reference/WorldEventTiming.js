/**
 * Frozen pre-port copies of WorldEventManager's expiry rules (playtest round 16 parity reference).
 */
export function referenceExpiryDay(day, duration) {
    return day + (duration || 1);
}

export function referenceStillRunning(today, expiry) {
    return today < expiry;
}

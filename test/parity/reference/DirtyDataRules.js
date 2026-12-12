/**
 * Frozen pre-port copies of DirtyDataSystem's caught test, doubled penalty and reputation floor
 * (playtest round 18 parity reference).
 */
export function referenceCaught(roll, risk) {
    return roll * 100 < risk;
}

export function referenceCaughtDelta(delta) {
    return delta * 2;
}

export function referenceReputationAfter(current, delta) {
    return Math.max(0, current + delta);
}

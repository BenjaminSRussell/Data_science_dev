/** Frozen pre-port copy of the gift gain rounding (playtest round 25 parity reference). */
export function referenceRoundGain(gain) {
    return Math.round(gain * 10) / 10;
}

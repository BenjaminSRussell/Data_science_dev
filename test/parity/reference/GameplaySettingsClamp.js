/** Frozen pre-port copy of GameplaySettings' numeric clamp (playtest round 24 parity reference). */
export function referenceClamp(n, min, max) {
    return Math.min(max, Math.max(min, n));
}

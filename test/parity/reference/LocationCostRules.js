/** Frozen pre-port copies of LocationDetailSystem's cost helpers (playtest round 28 parity reference). */
export function referenceSlots(value, fallback) {
    const n = Number.isFinite(Number(value)) ? Number(value) : null;
    if (n !== null && n >= 1) return Math.floor(n);
    const f = Number.isFinite(Number(fallback)) ? Number(fallback) : null;
    if (f !== null && f >= 1) return Math.floor(f);
    return 1;
}

export function referenceEnergy(value, fallback) {
    const n = Number.isFinite(Number(value)) ? Number(value) : null;
    if (n !== null && n >= 0) return Math.floor(n);
    const f = Number.isFinite(Number(fallback)) ? Number(fallback) : null;
    if (f !== null && f >= 0) return Math.floor(f);
    return 0;
}

export function referenceMoneyDebit(feature, effectMoney) {
    const fromFeature = Number.isFinite(Number(feature?.moneyCost ?? (feature?.cost > 0 ? feature.cost : null)))
        ? Number(feature?.moneyCost ?? (feature?.cost > 0 ? feature.cost : null)) : null;
    if (fromFeature !== null && fromFeature !== 0) return -Math.abs(fromFeature);
    const fromEffect = Number.isFinite(Number(effectMoney)) ? Number(effectMoney) : null;
    if (fromEffect !== null && fromEffect < 0) return fromEffect;
    return 0;
}

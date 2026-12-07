/**
 * Frozen copy of TimeManager.js dayPhaseForSlot as it was before the Rust port
 * (#3035). Used only by test/parity/dayPhaseForSlot.parity.test.js.
 */
export function dayPhaseForSlot(slot) {
    const s = Number(slot);
    if (!Number.isFinite(s)) return null;
    if (s <= 1) return 'morning';
    if (s <= 3) return 'afternoon';
    if (s === 4) return 'evening';
    return 'night';
}

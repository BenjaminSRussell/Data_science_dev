/**
 * Frozen pre-port copy of MapManager.slotsForRoute (playtest round 9 parity reference).
 * Only the static route-slot logic is copied; the rest of MapManager is not needed here.
 */
export class MapManagerSlotsReference {
    static TILES_PER_SLOT = 6;

    static slotsForRoute(path, raw) {
        if (!Array.isArray(path) || path.length < 2) return 0;
        const tiles = Number(raw);
        if (!(tiles > 0)) return 0;
        return Math.max(1, Math.ceil(tiles / MapManagerSlotsReference.TILES_PER_SLOT));
    }
}

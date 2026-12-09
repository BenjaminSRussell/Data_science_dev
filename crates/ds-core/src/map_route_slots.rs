//! Route time-slot cost (src/js/game/MapManager.js slotsForRoute). A route costs one time
//! slot per six tiles, rounded up, and at least one slot once it has tiles. A route needs at
//! least two path points. JS keeps the array check and the coercion of the raw tile count.

/// Tiles covered by one time slot.
pub const TILES_PER_SLOT: f64 = 6.0;

/// Slots for a route of `path_len` points covering `tiles` tiles. Zero when the path has
/// fewer than two points or the tile count is not positive (NaN included).
pub fn slots_for_route(path_len: f64, tiles: f64) -> f64 {
    // Written without negated comparisons (clippy::neg_cmp_op_on_partial_ord): NaN is treated as
    // invalid on both inputs, exactly as !(x >= 2.0) and !(x > 0.0) were.
    if path_len.is_nan() || path_len < 2.0 || tiles.is_nan() || tiles <= 0.0 {
        return 0.0;
    }
    (tiles / TILES_PER_SLOT).ceil().max(1.0)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rounds_tiles_up_to_whole_slots() {
        assert_eq!(slots_for_route(2.0, 6.0), 1.0);
        assert_eq!(slots_for_route(2.0, 7.0), 2.0);
        assert_eq!(slots_for_route(2.0, 12.0), 2.0);
    }

    #[test]
    fn any_routed_tile_costs_at_least_one_slot() {
        assert_eq!(slots_for_route(2.0, 0.5), 1.0);
    }

    #[test]
    fn short_or_empty_inputs_cost_nothing() {
        assert_eq!(slots_for_route(1.0, 10.0), 0.0);
        assert_eq!(slots_for_route(0.0, 10.0), 0.0);
        assert_eq!(slots_for_route(2.0, 0.0), 0.0);
        assert_eq!(slots_for_route(2.0, -3.0), 0.0);
        assert_eq!(slots_for_route(2.0, f64::NAN), 0.0);
    }
}

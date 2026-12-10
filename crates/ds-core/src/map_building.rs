//! Building placement rule (src/js/game/MapBuildingSystem.js). A building is centred in its
//! block: the start cell is the block origin plus floor((block size - building size) / 2) on
//! each axis. A building larger than its block starts before the origin (negative floor), which
//! the JS placement then rejects through its bounds checks. JS keeps the candidate search, the
//! road, occupancy and asset checks, and the building records.

/// Start cell along one axis for a building of `building` tiles centred in a block of `block`
/// tiles starting at `origin`.
pub fn building_start(origin: f64, block: f64, building: f64) -> f64 {
    origin + ((block - building) / 2.0).floor()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn centred_in_block() {
        assert_eq!(building_start(10.0, 5.0, 3.0), 11.0);
        assert_eq!(building_start(10.0, 4.0, 2.0), 11.0);
        assert_eq!(building_start(10.0, 3.0, 3.0), 10.0);
    }

    #[test]
    fn oversized_building_starts_before_origin() {
        // (2 - 3) / 2 = -0.5, floored to -1
        assert_eq!(building_start(10.0, 2.0, 3.0), 9.0);
    }
}

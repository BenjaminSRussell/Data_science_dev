//! Relationship stage index (src/js/data/relationshipStages.js relationshipStage,
//! #916). Given a 0-100 relationship value, the stage is the last tier whose
//! floor the value reaches. JS keeps the stage table (labels, colours) and maps
//! the index back to it. A non-finite value counts as 0, as before.

/// Floors of the five tiers, in order: Stranger, Friendly, Acquaintance,
/// Friend, Close Friend.
pub const STAGE_FLOORS: [f64; 5] = [0.0, 20.0, 40.0, 60.0, 80.0];

/// Index into the stage table for a relationship value.
pub fn stage_index(level: f64) -> usize {
    let value = if level.is_finite() { level } else { 0.0 };
    let mut index = 0;
    for (i, floor) in STAGE_FLOORS.iter().enumerate() {
        if value >= *floor {
            index = i;
        }
    }
    index
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tiers_change_at_their_floors() {
        assert_eq!(stage_index(0.0), 0);
        assert_eq!(stage_index(19.9), 0);
        assert_eq!(stage_index(20.0), 1);
        assert_eq!(stage_index(59.0), 2);
        assert_eq!(stage_index(60.0), 3);
        assert_eq!(stage_index(80.0), 4);
        assert_eq!(stage_index(100.0), 4);
    }

    #[test]
    fn negative_and_non_finite_are_stranger() {
        assert_eq!(stage_index(-5.0), 0);
        assert_eq!(stage_index(f64::NAN), 0);
        assert_eq!(stage_index(f64::INFINITY), 0);
    }
}

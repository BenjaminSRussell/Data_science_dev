//! NPC memory week index (src/js/game/NPCMemorySystem.js currentWeek). The game week is the
//! total day count divided by seven, rounded down. JS keeps the fallback to zero days when
//! there is no time manager.

/// Whole weeks elapsed: floor(total_days / 7). NaN stays NaN, as in JS.
pub fn week_index(total_days: f64) -> f64 {
    (total_days / 7.0).floor()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rounds_down_to_whole_weeks() {
        assert_eq!(week_index(0.0), 0.0);
        assert_eq!(week_index(6.0), 0.0);
        assert_eq!(week_index(7.0), 1.0);
        assert_eq!(week_index(20.0), 2.0);
    }

    #[test]
    fn nan_stays_nan() {
        assert!(week_index(f64::NAN).is_nan());
    }
}

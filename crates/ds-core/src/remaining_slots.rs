//! Time slots left today (src/js/game/TimeManager.js getRemainingSlots). It is the day's slot
//! count minus the current slot, never below zero. NaN stays NaN, as Math.max does in JS.

use crate::time::SLOTS_PER_DAY;

/// max(0, SLOTS_PER_DAY - time_slot), keeping NaN as NaN.
pub fn remaining_slots(time_slot: f64) -> f64 {
    let left = SLOTS_PER_DAY - time_slot;
    if left.is_nan() {
        left
    } else if left < 0.0 {
        0.0
    } else {
        left
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn counts_slots_after_the_current_one() {
        assert_eq!(remaining_slots(0.0), SLOTS_PER_DAY);
        assert_eq!(remaining_slots(SLOTS_PER_DAY - 1.0), 1.0);
    }

    #[test]
    fn never_below_zero() {
        assert_eq!(remaining_slots(SLOTS_PER_DAY), 0.0);
        assert_eq!(remaining_slots(SLOTS_PER_DAY + 3.0), 0.0);
    }

    #[test]
    fn nan_stays_nan() {
        assert!(remaining_slots(f64::NAN).is_nan());
    }
}

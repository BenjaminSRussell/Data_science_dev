//! Relationship gain shown after a gift (src/js/game/dialogue/ConversationScreen.js
//! giveSelectedGift, #2434). The gain is rounded to one decimal place. JS keeps the
//! sign prefix, the toast text and the gift call.

use crate::js_math;

/// Gain rounded to one decimal: round(gain * 10) / 10.
pub fn round_tenth(gain: f64) -> f64 {
    js_math::round(gain * 10.0) / 10.0
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rounds_to_one_decimal() {
        assert_eq!(round_tenth(2.25), 2.3);
        assert_eq!(round_tenth(-1.04), -1.0);
        assert_eq!(round_tenth(3.0), 3.0);
    }

    #[test]
    fn nan_stays_nan() {
        assert!(round_tenth(f64::NAN).is_nan());
    }
}

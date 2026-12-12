//! Gift gain rounding (src/js/helpers/NPCHelpers.js). The relationship gain shown in the gift
//! toast is rounded to one decimal place the way JS Math.round does it: round half toward
//! positive infinity, so -0.25 becomes -0.2 and 0.25 becomes 0.3. JS keeps the DOM, the gift
//! lookups, the reaction loading and the toast text.

/// Math.round(gain * 10) / 10 for finite values. NaN stays NaN, as the JS does.
pub fn round_gift_gain(gain: f64) -> f64 {
    if !gain.is_finite() {
        return gain;
    }
    (gain * 10.0 + 0.5).floor() / 10.0
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rounds_to_one_decimal_half_up() {
        assert_eq!(round_gift_gain(1.26), 1.3);
        assert_eq!(round_gift_gain(0.25), 0.3);
        assert_eq!(round_gift_gain(-0.25), -0.2);
        assert_eq!(round_gift_gain(0.0), 0.0);
        assert_eq!(round_gift_gain(2.0), 2.0);
    }

    #[test]
    fn non_finite_passes_through() {
        assert!(round_gift_gain(f64::NAN).is_nan());
        assert_eq!(round_gift_gain(f64::INFINITY), f64::INFINITY);
    }
}

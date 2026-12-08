//! Heat shown on the meter (src/js/ui/UIUpdater.js updateHeatMeter, #1234). Heat is
//! floored and kept between 0 and 100. JS keeps the crime-system read, the DOM writes and
//! the investigation toggle.

use crate::js_math;

/// Displayed heat: max(0, min(100, floor(heat))).
pub fn heat_display(heat: f64) -> f64 {
    js_math::max(0.0, js_math::min(100.0, heat.floor()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn heat_is_floored_and_kept_in_range() {
        assert_eq!(heat_display(42.9), 42.0);
        assert_eq!(heat_display(-3.0), 0.0);
        assert_eq!(heat_display(250.0), 100.0);
    }

    #[test]
    fn nan_stays_nan() {
        assert!(heat_display(f64::NAN).is_nan());
    }
}

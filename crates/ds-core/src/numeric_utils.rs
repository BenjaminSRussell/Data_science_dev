//! CommonUtils numeric helpers (src/js/utils/CommonUtils.js): clamp, lerp,
//! mapRange and the duration label, plus the ValidationUtils number predicates
//! (isPositive, isNonNegative, isInRange). formatPercent stays JS (toFixed rounding).

use crate::js_math;

/// Math.min(Math.max(value, min), max)
pub fn clamp(value: f64, min: f64, max: f64) -> f64 {
    js_math::min(js_math::max(value, min), max)
}

/// start + (end - start) * t
pub fn lerp(start: f64, end: f64, t: f64) -> f64 {
    start + (end - start) * t
}

/// ((value - inMin) * (outMax - outMin)) / (inMax - inMin) + outMin
pub fn map_range(value: f64, in_min: f64, in_max: f64, out_min: f64, out_max: f64) -> f64 {
    ((value - in_min) * (out_max - out_min)) / (in_max - in_min) + out_min
}

/// ValidationUtils.isPositive for a number: not NaN and greater than 0
pub fn is_positive(value: f64) -> bool {
    !value.is_nan() && value > 0.0
}

/// ValidationUtils.isNonNegative for a number: not NaN and at least 0
pub fn is_non_negative(value: f64) -> bool {
    !value.is_nan() && value >= 0.0
}

/// ValidationUtils.isInRange for numbers: value >= min && value <= max
pub fn is_in_range(value: f64, min: f64, max: f64) -> bool {
    value >= min && value <= max
}

/// Format a whole number the way JS template literals do (no trailing ".0",
/// and -0 prints as 0)
fn num(x: f64) -> String {
    if x.is_nan() {
        "NaN".to_string()
    } else if x == f64::INFINITY {
        "Infinity".to_string()
    } else if x == f64::NEG_INFINITY {
        "-Infinity".to_string()
    } else {
        format!("{}", x + 0.0)
    }
}

/// CommonUtils.formatDuration: "Nd Nh", "Nh Nm", "Nm Ns" or "Ns"
pub fn format_duration(ms: f64) -> String {
    let seconds = (ms / 1000.0).floor();
    let minutes = (seconds / 60.0).floor();
    let hours = (minutes / 60.0).floor();
    let days = (hours / 24.0).floor();

    if days > 0.0 {
        format!("{}d {}h", num(days), num(hours % 24.0))
    } else if hours > 0.0 {
        format!("{}h {}m", num(hours), num(minutes % 60.0))
    } else if minutes > 0.0 {
        format!("{}m {}s", num(minutes), num(seconds % 60.0))
    } else {
        format!("{}s", num(seconds))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn clamp_lerp_and_map() {
        assert_eq!(clamp(5.0, 0.0, 3.0), 3.0);
        assert_eq!(clamp(-1.0, 0.0, 3.0), 0.0);
        assert!(clamp(f64::NAN, 0.0, 3.0).is_nan());
        assert_eq!(lerp(0.0, 10.0, 0.25), 2.5);
        assert_eq!(map_range(5.0, 0.0, 10.0, 0.0, 100.0), 50.0);
    }

    #[test]
    fn duration_labels() {
        assert_eq!(format_duration(45_000.0), "45s");
        assert_eq!(format_duration(125_000.0), "2m 5s");
        assert_eq!(format_duration(3_725_000.0), "1h 2m");
        assert_eq!(format_duration(90_000_000.0), "1d 1h");
        assert_eq!(format_duration(-0.0), "0s");
        assert_eq!(format_duration(f64::NAN), "NaNs");
    }
}

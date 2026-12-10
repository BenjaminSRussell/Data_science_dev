//! Numeric setting clamp (src/js/game/settings/GameplaySettings.js). A finite value is held
//! inside its allowed range: min(max, max(min, value)). JS keeps the string coercion, the
//! finiteness check (non-finite input is rejected before this runs), the key and category
//! checks, and the boolean flags.

/// Clamp a finite value into [min, max] with the order the JS uses.
pub fn clamp_setting(value: f64, min: f64, max: f64) -> f64 {
    max.min(min.max(value))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn clamps_into_range() {
        assert_eq!(clamp_setting(150.0, 0.0, 100.0), 100.0);
        assert_eq!(clamp_setting(-3.0, 1.0, 10.0), 1.0);
        assert_eq!(clamp_setting(4.0, 1.0, 10.0), 4.0);
        assert_eq!(clamp_setting(0.0, 0.0, 100.0), 0.0);
    }
}

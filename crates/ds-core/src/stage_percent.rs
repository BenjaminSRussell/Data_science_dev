//! Progress bar fill for the active project stage (src/js/ui/UIUpdater.js
//! updateCareerScreen). The stage progress as a percentage of the stage's maximum,
//! capped at 100, or 0 when the stage has no positive maximum. JS keeps the stage lookup
//! and the DOM writes.

use crate::js_math;

/// Stage fill percentage: min(100, progress / max * 100) when max > 0, else 0.
pub fn stage_percent(progress: f64, max_progress: f64) -> f64 {
    if max_progress > 0.0 {
        js_math::min(100.0, (progress / max_progress) * 100.0)
    } else {
        0.0
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn share_of_the_maximum() {
        assert_eq!(stage_percent(25.0, 100.0), 25.0);
    }

    #[test]
    fn capped_at_one_hundred() {
        assert_eq!(stage_percent(150.0, 100.0), 100.0);
    }

    #[test]
    fn no_positive_maximum_gives_zero() {
        assert_eq!(stage_percent(10.0, 0.0), 0.0);
        assert_eq!(stage_percent(10.0, -5.0), 0.0);
    }
}

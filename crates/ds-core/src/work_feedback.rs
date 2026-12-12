//! Boss relationship and promotion readiness after a finished chart task
//! (src/js/game/WorkInteractionSystem.js recordTaskResult, #1542, #1809).
//! Great work (4 or 5 stars) adds (stars - 3) * 5 to promotion readiness and
//! stars - 2 to relationship. Poor work (1 or 2 stars) costs 1 relationship.
//! Both values end clamped to 0..100, as clampBoss does. JS keeps the Number()
//! coercions and the boss record update.

use crate::js_math;

/// Clamp a boss score to 0..100. A missing or non-numeric value counts as 0.
pub fn clamp_score(value: f64) -> f64 {
    js_math::max(0.0, js_math::min(100.0, js_math::or_zero(value)))
}

/// Relationship and readiness after one task, in that order.
pub fn boss_after_task(stars: f64, relationship: f64, readiness: f64) -> [f64; 2] {
    let s = js_math::or_zero(stars);
    let mut rel = relationship;
    let mut ready = readiness;
    if s >= 4.0 {
        // The original clamps both values inside increasePromotionReadiness before
        // the relationship gain, so an out-of-range start is clamped first.
        rel = clamp_score(rel);
        ready = clamp_score(ready + (s - 3.0) * 5.0);
        rel += s - 2.0;
    } else if s > 0.0 && s <= 2.0 {
        rel -= 1.0;
    }
    [clamp_score(rel), clamp_score(ready)]
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn great_work_raises_readiness_and_goodwill() {
        assert_eq!(boss_after_task(5.0, 50.0, 20.0), [53.0, 30.0]);
        assert_eq!(boss_after_task(4.0, 50.0, 20.0), [52.0, 25.0]);
    }

    #[test]
    fn poor_work_costs_goodwill_only() {
        assert_eq!(boss_after_task(2.0, 50.0, 20.0), [49.0, 20.0]);
        assert_eq!(boss_after_task(1.0, 0.0, 20.0), [0.0, 20.0]);
    }

    #[test]
    fn middling_work_and_bad_input_only_clamp() {
        assert_eq!(boss_after_task(3.0, 50.0, 20.0), [50.0, 20.0]);
        assert_eq!(boss_after_task(f64::NAN, 50.0, 20.0), [50.0, 20.0]);
        assert_eq!(boss_after_task(5.0, 99.0, 99.0), [100.0, 100.0]);
        // Out-of-range start: clamped to 0 before the +2 gain, as the original does
        assert_eq!(boss_after_task(4.0, -20.0, 20.0), [2.0, 25.0]);
    }
}

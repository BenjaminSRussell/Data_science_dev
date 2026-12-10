//! Visual tier rules (src/js/game/visual/VisualProgressionSystem.js). When a milestone is
//! reached, the skill points that count toward one, the current tier from the tiers unlocked,
//! and each tier's backdrop number. JS keeps the milestone table, sprites, DOM and saves.
//!
//! Tiers are numbered 0 basic, 1 mid, 2 premium.

use crate::js_math;

/// Backdrop number per tier: basic 00, mid 04, premium 09.
pub const BACKDROPS: [u32; 3] = [0, 4, 9];

/// Whether a stat has reached a milestone's threshold (NaN never reaches).
pub fn milestone_reached(value: f64, threshold: f64) -> bool {
    value >= threshold
}

/// Skill points a stat counts toward the skills milestones: its level above 10. JS passes
/// `Number(s.value)`; NaN counts as 0.
pub fn skill_points(value: f64) -> f64 {
    js_math::max(0.0, js_math::or_zero(value) - 10.0)
}

/// Total skill points over every stat, added in order as JS's reduce does.
pub fn total_skill_points(values: &[f64]) -> f64 {
    values.iter().fold(0.0, |sum, v| sum + skill_points(*v))
}

/// The current tier: the highest unlocked.
pub fn current_tier(mid: bool, premium: bool) -> u32 {
    if premium {
        2
    } else if mid {
        1
    } else {
        0
    }
}

/// A tier's backdrop number; an unknown tier uses basic's.
pub fn backdrop(tier: i32) -> u32 {
    usize::try_from(tier)
        .ok()
        .and_then(|t| BACKDROPS.get(t).copied())
        .unwrap_or(BACKDROPS[0])
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tiers() {
        assert!(milestone_reached(10000.0, 10000.0) && !milestone_reached(f64::NAN, 0.0));
        assert_eq!(skill_points(14.0), 4.0);
        assert_eq!(skill_points(f64::NAN), 0.0);
        assert_eq!(skill_points(3.0), 0.0);
        assert_eq!(total_skill_points(&[12.0, 20.0, f64::NAN]), 12.0);
        assert_eq!(current_tier(true, true), 2);
        assert_eq!(current_tier(true, false), 1);
        assert_eq!(current_tier(false, false), 0);
        assert_eq!(backdrop(1), 4);
        assert_eq!(backdrop(-1), 0);
        assert_eq!(backdrop(7), 0);
    }
}

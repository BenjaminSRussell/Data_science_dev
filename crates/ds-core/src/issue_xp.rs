//! XP gain per stat from a GitHub issue (src/js/game/github/GitHubIssuesSystem.js
//! awardSkillXP, #1737). Each stat's summed XP is rounded to a whole point with a
//! floor of 1. JS keeps the skill-to-stat mapping, the per-skill split and the XP writes.

use crate::js_math;

/// Whole-point XP gain for a stat: max(1, round(xp)).
pub fn stat_gain(xp: f64) -> f64 {
    js_math::max(1.0, js_math::round(xp))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rounds_to_whole_points() {
        assert_eq!(stat_gain(6.67), 7.0);
        assert_eq!(stat_gain(2.5), 3.0);
    }

    #[test]
    fn never_below_one() {
        assert_eq!(stat_gain(0.2), 1.0);
        assert_eq!(stat_gain(0.0), 1.0);
    }
}

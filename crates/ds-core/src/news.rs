//! News event probability (src/js/game/NewsManager.js, rollProbability).
//! Competitor poaching scales with the competition setting; every other
//! event keeps its table probability. JS reads the setting and supplies it.

use crate::js_math;

/// Competition setting that leaves the table value unchanged (#2276)
pub const COMPETITION_DEFAULT: f64 = 50.0;

#[derive(Debug, Clone, Default, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProbabilityInput {
    /// Table probability; NaN and missing count as 0
    pub probability: f64,
    /// True only for competitor_steal, the event the setting scales
    pub scaled_by_competition: bool,
    pub competition: f64,
}

/// Probability actually rolled. Scaled events are clamped to 0..=1.
pub fn roll_probability(input: &ProbabilityInput) -> f64 {
    let base = js_math::or_zero(input.probability);
    if !input.scaled_by_competition {
        return base;
    }
    js_math::min(1.0, js_math::max(0.0, base * (input.competition / COMPETITION_DEFAULT)))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn input(probability: f64, scaled: bool, competition: f64) -> ProbabilityInput {
        ProbabilityInput {
            probability,
            scaled_by_competition: scaled,
            competition,
        }
    }

    #[test]
    fn unscaled_events_keep_their_table_probability() {
        assert_eq!(roll_probability(&input(0.3, false, 100.0)), 0.3);
        assert_eq!(roll_probability(&input(f64::NAN, false, 50.0)), 0.0);
    }

    #[test]
    fn competition_scales_poaching_and_clamps() {
        assert!((roll_probability(&input(0.04, true, 100.0)) - 0.08).abs() < 1e-12);
        assert_eq!(roll_probability(&input(0.04, true, 0.0)), 0.0);
        assert_eq!(roll_probability(&input(0.9, true, 100.0)), 1.0);
    }
}

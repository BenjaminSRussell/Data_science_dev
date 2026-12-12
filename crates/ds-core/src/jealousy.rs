//! Jealousy level steps (src/js/game/social/JealousySystem.js increaseJealousy
//! and reduceJealousy). JS keeps the map, the relationship bookkeeping, the
//! NPC flags and the random message; these functions give the new level and
//! which thresholds were crossed.

use crate::js_math;

/// Level above which an NPC's relationship takes a one-time hit (#1408)
pub const RELATIONSHIP_HIT_LEVEL: f64 = 50.0;
/// Level above which an NPC stops talking and may break down (#2182)
pub const STOP_TALKING_LEVEL: f64 = 75.0;
/// Level below which an NPC may start talking again (#1859)
pub const CALM_LEVEL: f64 = 50.0;

#[derive(Debug, Clone, Default, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct IncreaseInput {
    /// Current level, with `|| 0` already applied
    pub current: f64,
    /// Amount already coerced by Number() and checked finite and positive
    pub amount: f64,
}

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IncreaseOutput {
    pub new_level: f64,
    /// Level crossed RELATIONSHIP_HIT_LEVEL on this increase
    pub crossed_relationship_hit: bool,
    /// Level crossed STOP_TALKING_LEVEL on this increase
    pub crossed_stop_talking: bool,
}

/// Level after an increase, capped at 100, plus the thresholds crossed.
pub fn increase(input: &IncreaseInput) -> IncreaseOutput {
    let current = input.current;
    let new_level = js_math::min(100.0, current + input.amount);
    IncreaseOutput {
        new_level,
        crossed_relationship_hit: current <= RELATIONSHIP_HIT_LEVEL && new_level > RELATIONSHIP_HIT_LEVEL,
        crossed_stop_talking: current <= STOP_TALKING_LEVEL && new_level > STOP_TALKING_LEVEL,
    }
}

#[derive(Debug, Clone, Default, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReduceInput {
    /// Current level, with `|| 0` already applied
    pub current: f64,
    /// Amount already coerced with Number()
    pub amount: f64,
}

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReduceOutput {
    pub new_level: f64,
    /// Level dropped below CALM_LEVEL: the NPC may talk again
    pub calmed: bool,
}

/// Level after a reduction, floored at 0, and whether the NPC has calmed.
pub fn reduce(input: &ReduceInput) -> ReduceOutput {
    let new_level = js_math::max(0.0, input.current - input.amount);
    ReduceOutput {
        new_level,
        calmed: new_level < CALM_LEVEL,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn inc(current: f64, amount: f64) -> IncreaseOutput {
        increase(&IncreaseInput { current, amount })
    }

    #[test]
    fn increase_caps_at_100() {
        assert_eq!(inc(95.0, 20.0).new_level, 100.0);
        assert_eq!(inc(0.0, 10.0).new_level, 10.0);
    }

    #[test]
    fn thresholds_fire_only_when_crossed() {
        assert!(inc(45.0, 10.0).crossed_relationship_hit);
        assert!(!inc(55.0, 10.0).crossed_relationship_hit);
        assert!(inc(70.0, 10.0).crossed_stop_talking);
        assert!(!inc(80.0, 10.0).crossed_stop_talking);
    }

    #[test]
    fn reduce_floors_at_zero_and_reports_calm() {
        assert_eq!(
            reduce(&ReduceInput {
                current: 1.0,
                amount: 2.0
            })
            .new_level,
            0.0
        );
        assert!(
            reduce(&ReduceInput {
                current: 52.0,
                amount: 3.0
            })
            .calmed
        );
        assert!(
            !reduce(&ReduceInput {
                current: 60.0,
                amount: 3.0
            })
            .calmed
        );
    }
}

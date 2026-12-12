//! Office environment selection rules (src/js/game/EnvironmentManager.js):
//! which time-of-day band the game hour falls in, the weighted weather pick,
//! and the daily office-event roll. JS owns the tables, the DOM and the
//! Math.random() draws, and takes the draws in the same order as before.

#[derive(Debug, Clone, Default, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TimeSlotInput {
    pub hour: f64,
    /// Hours covered by each time-of-day band, in table order
    pub slots: Vec<Vec<f64>>,
}

/// First band whose hours include the given hour, or None
pub fn time_slot_index(input: &TimeSlotInput) -> Option<usize> {
    input.slots.iter().position(|hours| hours.contains(&input.hour))
}

#[derive(Debug, Clone, Default, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WeightedInput {
    pub weights: Vec<f64>,
    /// The week's Math.random() draw in [0, 1), scaled by the total weight
    pub unit_roll: f64,
}

/// Weighted pick: the first entry where the remaining roll drops to zero or
/// below. None when nothing is reached (the caller keeps its current value).
pub fn weighted_index(input: &WeightedInput) -> Option<usize> {
    let total: f64 = input.weights.iter().fold(0.0, |sum, w| sum + w);
    let mut random = input.unit_roll * total;
    for (i, weight) in input.weights.iter().enumerate() {
        random -= weight;
        if random <= 0.0 {
            return Some(i);
        }
    }
    None
}

#[derive(Debug, Clone, Default, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EventChanceInput {
    pub roll: f64,
    pub chance: f64,
}

/// Whether today's office event is rolled. `!(roll >= chance)` keeps the
/// original behaviour for a NaN roll, which passed the check.
pub fn event_passes(input: &EventChanceInput) -> bool {
    matches!(
        input.roll.partial_cmp(&input.chance),
        None | Some(std::cmp::Ordering::Less)
    )
}

#[derive(Debug, Clone, Default, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EventPickInput {
    pub roll: f64,
    pub count: f64,
}

/// Index into the office event list. Anything out of range (including a
/// NaN roll) falls back to 0, as the JS `|| list[0]` did.
pub fn event_index(input: &EventPickInput) -> usize {
    let index = (input.roll * input.count).floor();
    if index >= 0.0 && index < input.count {
        index as usize
    } else {
        0
    }
}

/// Energy after a mood boost, capped at the maximum: min(max, energy + boost)
/// (EnvironmentManager.applyEventEffect, mood_boost).
pub fn energy_after_boost(energy: f64, max: f64, boost: f64) -> f64 {
    crate::js_math::min(max, energy + boost)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hour_maps_to_first_matching_band() {
        let input = TimeSlotInput {
            hour: 9.0,
            slots: vec![vec![6.0, 7.0], vec![9.0, 10.0], vec![9.0]],
        };
        assert_eq!(time_slot_index(&input), Some(1));
        let none = TimeSlotInput { hour: 3.0, ..input };
        assert_eq!(time_slot_index(&none), None);
    }

    #[test]
    fn weighted_pick_follows_the_cumulative_weights() {
        let input = |unit_roll| WeightedInput {
            weights: vec![1.0, 3.0],
            unit_roll,
        };
        assert_eq!(weighted_index(&input(0.1)), Some(0));
        assert_eq!(weighted_index(&input(0.5)), Some(1));
        assert_eq!(weighted_index(&input(0.99)), Some(1));
    }

    #[test]
    fn event_roll_passes_below_chance_and_indexes_in_range() {
        assert!(event_passes(&EventChanceInput {
            roll: 0.1,
            chance: 0.25
        }));
        assert!(!event_passes(&EventChanceInput {
            roll: 0.25,
            chance: 0.25
        }));
        assert_eq!(event_index(&EventPickInput { roll: 0.99, count: 4.0 }), 3);
        assert_eq!(
            event_index(&EventPickInput {
                roll: f64::NAN,
                count: 4.0
            }),
            0
        );
    }
}

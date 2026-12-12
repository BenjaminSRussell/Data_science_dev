//! AI companion rules (src/js/game/AISystem.js): processing power, the
//! stage-specific intelligence modifiers, and training XP with level-ups.
//! Random stat rolls stay in JS (one per level gained, drawn in order).

/// Cleaning-bug chance removed per intelligenceRating point (#1806)
pub const INTELLIGENCE_ERROR_CUT: f64 = 0.02;
/// Modeling stages get half the rating as extra work; cleaning gets all of it
pub const MODELING_INTELLIGENCE_FACTOR: f64 = 0.5;

/// (speed * 1.5) + (hardwareBonus * 2), where hardwareBonus is the sum of the
/// installed hardware multipliers (summed in JS)
pub fn processing_power(speed: f64, hardware_bonus: f64) -> f64 {
    (speed * 1.5) + (hardware_bonus * 2.0)
}

#[derive(Debug, Clone, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StageInput {
    /// intelligenceRating (intelligence + level * 0.5), as a number
    pub rating: f64,
    pub is_cleaning: bool,
    pub is_modeling: bool,
}

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StageModifiers {
    pub work: f64,
    pub error_cut: f64,
}

/// AISystem.modifiersForStage. A non-finite or non-positive rating counts as 0.
pub fn stage_modifiers(input: &StageInput) -> StageModifiers {
    let safe = if input.rating.is_finite() && input.rating > 0.0 {
        input.rating
    } else {
        0.0
    };
    if input.is_cleaning {
        StageModifiers {
            work: safe,
            error_cut: safe * INTELLIGENCE_ERROR_CUT,
        }
    } else if input.is_modeling {
        StageModifiers {
            work: safe * MODELING_INTELLIGENCE_FACTOR,
            error_cut: 0.0,
        }
    } else {
        StageModifiers {
            work: 0.0,
            error_cut: 0.0,
        }
    }
}

#[derive(Debug, Clone, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TrainInput {
    /// Data Points spent (already clamped to >= 0 in JS)
    pub data_points: f64,
    pub training_multiplier: f64,
    pub xp: f64,
    pub level: f64,
    pub xp_to_next_level: f64,
}

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TrainOutput {
    pub xp_gained: f64,
    pub xp: f64,
    pub level: f64,
    pub xp_to_next_level: f64,
    /// One random stat roll is drawn in JS per level gained
    pub levels_gained: f64,
}

/// AISystem.train, minus the random stat rolls. XP is floor(points * 10 *
/// training multiplier); each level-up subtracts the threshold and grows it by
/// 1.5x (floored). A threshold of 0 or less would loop forever in the original,
/// so the loop stops there instead.
pub fn train(input: &TrainInput) -> TrainOutput {
    let xp_gained = (input.data_points * 10.0 * input.training_multiplier).floor();
    let mut xp = input.xp + xp_gained;
    let mut level = input.level;
    let mut xp_to_next_level = input.xp_to_next_level;
    let mut levels_gained = 0.0;

    while xp >= xp_to_next_level {
        if xp_to_next_level <= 0.0 {
            break;
        }
        level += 1.0;
        xp -= xp_to_next_level;
        xp_to_next_level = (xp_to_next_level * 1.5).floor();
        levels_gained += 1.0;
    }

    TrainOutput {
        xp_gained,
        xp,
        level,
        xp_to_next_level,
        levels_gained,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn processing_power_formula() {
        assert_eq!(processing_power(2.0, 3.0), 9.0);
    }

    #[test]
    fn one_level_up_grows_threshold() {
        let out = train(&TrainInput {
            data_points: 10.0,
            training_multiplier: 1.0,
            xp: 0.0,
            level: 1.0,
            xp_to_next_level: 100.0,
        });
        assert_eq!(out.xp_gained, 100.0);
        assert_eq!(out.levels_gained, 1.0);
        assert_eq!(out.level, 2.0);
        assert_eq!(out.xp, 0.0);
        assert_eq!(out.xp_to_next_level, 150.0);
    }

    #[test]
    fn zero_threshold_does_not_hang() {
        let out = train(&TrainInput {
            data_points: 1.0,
            training_multiplier: 1.0,
            xp: 0.0,
            level: 1.0,
            xp_to_next_level: 0.0,
        });
        assert_eq!(out.levels_gained, 0.0);
    }
}

/// Next level threshold: the current one grown 1.5x and floored (AISystem.checkLevelUp).
pub fn next_threshold(threshold: f64) -> f64 {
    (threshold * 1.5).floor()
}

/// Threshold for a level, from the base of 100 grown once per level below it
/// (AISystem.fromJSON for saves without xpToNextLevel). Levels of 1 or less keep 100.
pub fn threshold_for_level(level: f64) -> f64 {
    let mut threshold = 100.0;
    let mut lvl = 1.0;
    while lvl < level {
        threshold = next_threshold(threshold);
        lvl += 1.0;
    }
    threshold
}

#[cfg(test)]
mod threshold_tests {
    use super::*;

    #[test]
    fn next_threshold_grows_and_floors() {
        assert_eq!(next_threshold(100.0), 150.0);
        assert_eq!(next_threshold(151.0), 226.0);
    }

    #[test]
    fn threshold_for_level_grows_once_per_level_below() {
        assert_eq!(threshold_for_level(1.0), 100.0);
        assert_eq!(threshold_for_level(2.0), 150.0);
        assert_eq!(threshold_for_level(3.0), 225.0);
        assert_eq!(threshold_for_level(0.0), 100.0);
    }
}

/// Completed training epochs at a progress percentage: floor((progress / 100) x epochs)
/// (AITrainingStoryline.updateTrainingProgress).
pub fn epoch_for_progress(progress: f64, epochs: f64) -> f64 {
    ((progress / 100.0) * epochs).floor()
}

#[cfg(test)]
mod epoch_tests {
    use super::*;

    #[test]
    fn epochs_floor_the_share_of_progress() {
        assert_eq!(epoch_for_progress(50.0, 8.0), 4.0);
        assert_eq!(epoch_for_progress(99.0, 8.0), 7.0);
        assert_eq!(epoch_for_progress(0.0, 8.0), 0.0);
    }
}

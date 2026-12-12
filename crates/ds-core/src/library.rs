//! LibraryEffects.js: mechanical bonuses from learned libraries (#2418).
//! The owned-library list (GameState.unlockedLibraries) is the source of truth.

/// Library ids, as stored in GameState.unlockedLibraries
pub const SOUP: &str = "lib_soup";
pub const PANDAS: &str = "lib_pandas";
pub const REGEX: &str = "lib_regex";
pub const TENSORFLOW: &str = "lib_tensorflow";
pub const PYTORCH: &str = "lib_pytorch";

/// BeautifulSoup: scraping speed on static sites
pub const STATIC_SCRAPE_SPEED: f64 = 1.1;
/// Pandas: data-cleaning work multiplier
pub const CLEANING_EFFICIENCY: f64 = 1.2;
/// Chance a cleaning tick hits a bug before RegEx
pub const CLEANING_BUG_CHANCE: f64 = 0.2;
/// RegEx: that chance is cut in half
pub const CLEANING_BUG_FACTOR: f64 = 0.5;
/// TensorFlow: AI training XP multiplier
pub const TRAINING_EFFECTIVENESS: f64 = 1.5;
/// PyTorch: added to the companion's creativity stat
pub const CREATIVITY_BONUS: f64 = 2.0;

fn has(owned: &[String], id: &str) -> bool {
    owned.iter().any(|o| o == id)
}

/// Inputs from JS: the owned libraries, the stage flags, the companion's raw
/// creativity (NaN when absent), and the libraries a record requires
#[derive(Debug, Clone, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LibraryInput {
    pub owned: Vec<String>,
    pub is_static_scrape: bool,
    pub is_cleaning: bool,
    pub creativity_base: f64,
    pub required: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LibraryOutput {
    pub stage_work_multiplier: f64,
    pub cleaning_bug_chance: f64,
    pub training_xp_multiplier: f64,
    pub creativity_bonus: f64,
    pub effective_creativity: f64,
    pub requirement_met: bool,
}

/// Every library effect for one snapshot. A record with no requirement passes
/// with an empty `required` list, as `libraryRequirementMet` did.
pub fn effects(input: &LibraryInput) -> LibraryOutput {
    let owned = &input.owned;

    // Soup speeds static scraping; Pandas speeds cleaning. Otherwise 1.
    let stage_work_multiplier = if input.is_static_scrape && has(owned, SOUP) {
        STATIC_SCRAPE_SPEED
    } else if input.is_cleaning && has(owned, PANDAS) {
        CLEANING_EFFICIENCY
    } else {
        1.0
    };

    // 20% normally, 10% once RegEx is learned
    let base_chance = CLEANING_BUG_CHANCE;
    let cleaning_bug_chance = if has(owned, REGEX) {
        base_chance * CLEANING_BUG_FACTOR
    } else {
        base_chance
    };

    let training_xp_multiplier = if has(owned, TENSORFLOW) {
        TRAINING_EFFECTIVENESS
    } else {
        1.0
    };

    let creativity_bonus = if has(owned, PYTORCH) { CREATIVITY_BONUS } else { 0.0 };

    // A non-finite base counts as 0, as `Number.isFinite(base) ? base : 0` did
    let base = if input.creativity_base.is_finite() {
        input.creativity_base
    } else {
        0.0
    };
    let effective_creativity = base + creativity_bonus;

    let requirement_met = input.required.iter().all(|id| has(owned, id));

    LibraryOutput {
        stage_work_multiplier,
        cleaning_bug_chance,
        training_xp_multiplier,
        creativity_bonus,
        effective_creativity,
        requirement_met,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn input(owned: &[&str]) -> LibraryInput {
        LibraryInput {
            owned: owned.iter().map(|s| s.to_string()).collect(),
            is_static_scrape: false,
            is_cleaning: false,
            creativity_base: 3.0,
            required: vec![],
        }
    }

    #[test]
    fn owning_nothing_is_neutral() {
        let out = effects(&input(&[]));
        assert_eq!(out.stage_work_multiplier, 1.0);
        assert_eq!(out.cleaning_bug_chance, 0.2);
        assert_eq!(out.training_xp_multiplier, 1.0);
        assert_eq!(out.creativity_bonus, 0.0);
        assert_eq!(out.effective_creativity, 3.0);
        assert!(out.requirement_met);
    }

    #[test]
    fn regex_halves_bug_chance_and_pytorch_adds_creativity() {
        let out = effects(&input(&[REGEX, PYTORCH]));
        assert_eq!(out.cleaning_bug_chance, 0.1);
        assert_eq!(out.effective_creativity, 5.0);
    }
}

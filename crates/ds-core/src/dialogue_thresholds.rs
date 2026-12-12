//! NPC dialogue cutoffs (src/js/game/dialogue/NPCDialogueLoader.js). getDialogueForStage picks the
//! dialogue stage from the relationship level, and getAgeGroup picks the age band for age-specific
//! lines. Comparisons are the JS ones, so NaN falls through to the lowest band in both cases.

/// Dialogue stage key for a relationship level: close_friend at 80, friend at 60, acquaintance at
/// 40, friendly at 20, otherwise stranger.
pub fn dialogue_stage_for_level(level: f64) -> &'static str {
    if level >= 80.0 {
        "close_friend"
    } else if level >= 60.0 {
        "friend"
    } else if level >= 40.0 {
        "acquaintance"
    } else if level >= 20.0 {
        "friendly"
    } else {
        "stranger"
    }
}

/// Age band key: young under 25, adult under 40, middle_aged under 60, otherwise elderly.
pub fn age_group(age: f64) -> &'static str {
    if age < 25.0 {
        "young"
    } else if age < 40.0 {
        "adult"
    } else if age < 60.0 {
        "middle_aged"
    } else {
        "elderly"
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stage_boundaries() {
        assert_eq!(dialogue_stage_for_level(0.0), "stranger");
        assert_eq!(dialogue_stage_for_level(20.0), "friendly");
        assert_eq!(dialogue_stage_for_level(40.0), "acquaintance");
        assert_eq!(dialogue_stage_for_level(60.0), "friend");
        assert_eq!(dialogue_stage_for_level(80.0), "close_friend");
        assert_eq!(dialogue_stage_for_level(f64::NAN), "stranger");
    }

    #[test]
    fn age_band_boundaries() {
        assert_eq!(age_group(24.0), "young");
        assert_eq!(age_group(25.0), "adult");
        assert_eq!(age_group(40.0), "middle_aged");
        assert_eq!(age_group(60.0), "elderly");
        assert_eq!(age_group(f64::NAN), "elderly");
    }
}

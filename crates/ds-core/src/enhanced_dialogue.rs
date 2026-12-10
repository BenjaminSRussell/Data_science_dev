//! Relationship gates in the deep-story dialogue (src/js/game/dialogue/EnhancedDialogueSystem.js).
//! How deep a conversation can go at a relationship level, which greeting and which work or
//! life answer it gets, whether a story reveal is unlocked, and whether a story phase is open.
//! JS keeps the stories, node building and every line of text.
//!
//! Comparisons follow JS: NaN fails every comparison, so a NaN level unlocks nothing, gets the
//! warmest greeting band and the deepest answer band, as the original if/else chains did.

/// Levels that open each deeper set of questions: background, dream, values, secrets.
pub const DEPTH_LEVELS: [f64; 4] = [10.0, 25.0, 40.0, 60.0];

/// How many of the depth levels the relationship has reached (0..=4).
pub fn depth(level: f64) -> u32 {
    DEPTH_LEVELS.iter().filter(|t| level >= **t).count() as u32
}

/// Greeting band: 0 stranger (<10), 1 acquaintance (<25), 2 friend (<50), 3 close (<75), 4 best.
pub fn greeting_band(level: f64) -> u32 {
    [10.0, 25.0, 50.0, 75.0]
        .iter()
        .position(|t| level < *t)
        .map_or(4, |i| i as u32)
}

/// Work and life answer band: 0 (<25), 1 (<50), 2 deeper.
pub fn answer_band(level: f64) -> u32 {
    [25.0, 50.0].iter().position(|t| level < *t).map_or(2, |i| i as u32)
}

/// Whether a story reveal needing `required` is unlocked.
pub fn reveal_unlocked(level: f64, required: f64) -> bool {
    level >= required
}

/// Whether a phase whose trigger needs `required` (JS passes `relationship || 0`) is open.
pub fn phase_open(level: f64, required: f64) -> bool {
    level >= required || level.is_nan() || required.is_nan()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn gates() {
        assert_eq!(depth(9.0), 0);
        assert_eq!(depth(25.0), 2);
        assert_eq!(depth(60.0), 4);
        assert_eq!(depth(f64::NAN), 0);
        assert_eq!(greeting_band(9.9), 0);
        assert_eq!(greeting_band(50.0), 3);
        assert_eq!(greeting_band(f64::NAN), 4);
        assert_eq!(answer_band(24.0), 0);
        assert_eq!(answer_band(49.0), 1);
        assert_eq!(answer_band(f64::NAN), 2);
        assert!(reveal_unlocked(30.0, 30.0) && !reveal_unlocked(f64::NAN, 0.0));
        assert!(phase_open(f64::NAN, 10.0) && !phase_open(5.0, 10.0));
    }
}

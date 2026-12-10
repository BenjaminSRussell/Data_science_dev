//! NPC greeting pools and selection (src/js/game/NPCManager.js, FINISH item 30 greeting
//! slice). Which template pool a relationship gets, the personality fallback greetings, and
//! the pick from a pool. JS keeps DIALOGUE_TEMPLATES (other code reads it), the dialogue tree
//! and memory greetings, Math.random and the {name} fill-in.
//!
//! Comparisons follow JS: NaN fails every comparison, so a NaN relationship gets the
//! max-relationship pool, as the original if/else chain did.

/// Template pools, in order: first meeting, then by relationship band.
pub const POOLS: [&str; 5] = [
    "first_meeting",
    "low_relationship",
    "medium_relationship",
    "high_relationship",
    "max_relationship",
];

/// Relationship levels that end the low, medium and high bands (RELATIONSHIP_STAGES).
pub const POOL_LEVELS: [f64; 3] = [40.0, 60.0, 80.0];

/// The personality fallback greetings, with friendly first (the default).
pub const PERSONALITY_GREETINGS: [(&str, [&str; 3]); 5] = [
    (
        "friendly",
        [
            "Hey! Great to see you!",
            "Hi there! How's it going?",
            "Hello! Always happy to chat!",
        ],
    ),
    (
        "professional",
        [
            "Good day. How can I assist you?",
            "Hello. What brings you here?",
            "Greetings. How may I help?",
        ],
    ),
    (
        "competitive",
        [
            "Oh, it's you. What do you want?",
            "Hey. Still trying to keep up?",
            "What's up? Got something to prove?",
        ],
    ),
    ("mysterious", ["...", "You again.", "*nods silently*"]),
    (
        "generous",
        [
            "Hello! I'm here to help!",
            "Hi! Need anything?",
            "Welcome! What can I do for you?",
        ],
    ),
];

/// The template pool (index into POOLS) for a relationship. A first meeting always gets the
/// first-meeting pool.
pub fn pool_index(relationship: f64, first_meeting: bool) -> usize {
    if first_meeting {
        return 0;
    }
    POOL_LEVELS.iter().position(|t| relationship < *t).map_or(4, |i| i + 1)
}

/// The entry a draw in [0, 1) picks from a pool of `len`.
pub fn pick(draw: f64, len: f64) -> f64 {
    (draw * len).floor()
}

/// The personality fallback greeting a draw picks; unknown personalities speak as friendly.
pub fn personality_greeting(personality: &str, draw: f64) -> Option<&'static str> {
    let lines = PERSONALITY_GREETINGS
        .iter()
        .find(|(name, _)| *name == personality)
        .map_or(&PERSONALITY_GREETINGS[0].1, |(_, lines)| lines);
    let i = pick(draw, lines.len() as f64);
    if i >= 0.0 { lines.get(i as usize).copied() } else { None }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pools_and_picks() {
        assert_eq!(pool_index(90.0, true), 0);
        assert_eq!(pool_index(39.0, false), 1);
        assert_eq!(pool_index(40.0, false), 2);
        assert_eq!(pool_index(79.9, false), 3);
        assert_eq!(pool_index(80.0, false), 4);
        assert_eq!(pool_index(f64::NAN, false), 4);
        assert_eq!(POOLS[pool_index(10.0, false)], "low_relationship");
        assert_eq!(pick(0.99, 2.0), 1.0);
        assert_eq!(personality_greeting("mysterious", 0.5), Some("You again."));
        assert_eq!(personality_greeting("nobody", 0.0), Some("Hey! Great to see you!"));
        assert_eq!(personality_greeting("friendly", 1.0), None);
    }
}

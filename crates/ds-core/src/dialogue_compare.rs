//! Numeric comparison for dialogue trigger conditions
//! (src/js/game/dialogue/RelationshipDialogueSystem.js conditionHolds). JS parses
//! the condition string ('>40', '<=3', ...) and checks that the actual value is
//! finite; this module applies the operator. An unknown operator falls through
//! to equality, as the JS switch did.

/// Compare `value` with `limit` using the operator from a condition string.
pub fn compare(op: &str, value: f64, limit: f64) -> bool {
    match op {
        ">" => value > limit,
        ">=" => value >= limit,
        "<" => value < limit,
        "<=" => value <= limit,
        _ => value == limit,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn each_operator_compares_as_written() {
        assert!(compare(">", 41.0, 40.0));
        assert!(!compare(">", 40.0, 40.0));
        assert!(compare(">=", 40.0, 40.0));
        assert!(compare("<", 39.0, 40.0));
        assert!(!compare("<", 40.0, 40.0));
        assert!(compare("<=", 40.0, 40.0));
    }

    #[test]
    fn equality_is_the_default() {
        assert!(compare("==", 3.0, 3.0));
        assert!(!compare("==", 3.0, 4.0));
        assert!(compare("", 3.0, 3.0));
    }
}

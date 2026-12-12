//! Daily NPC availability pick (src/js/game/events/EventSystem.js isNPCAvailable, #1704).
//! The key `"<npcId>:<day>"` is hashed as a 32-bit value (h * 31 + code unit, over the
//! UTF-16 code units JS sees) and the NPC is out when hash % 100 is at or above the
//! availability share * 100. JS keeps the guards (no effect, share >= 1, share <= 0)
//! and builds the key.

/// 32-bit hash of a key, over its UTF-16 code units, as `(h * 31 + c) >>> 0` in JS.
pub fn npc_hash(key: &str) -> f64 {
    let mut h: u32 = 0;
    for unit in key.encode_utf16() {
        h = h.wrapping_mul(31).wrapping_add(unit as u32);
    }
    h as f64
}

/// Whether the NPC keyed by `key` is around for an availability `share` (0..1).
/// A NaN share is never available, as the JS comparison is false for it.
pub fn npc_available(key: &str, share: f64) -> bool {
    (npc_hash(key) % 100.0) < share * 100.0
}

/// Lowest availability share recorded so far for the day (Math.min in recordEffects).
pub fn merge_availability(prev: f64, next: f64) -> f64 {
    crate::js_math::min(prev, next)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn empty_key_hashes_to_zero() {
        assert_eq!(npc_hash(""), 0.0);
    }

    #[test]
    fn hash_matches_the_js_fold() {
        // "a" = 97; "ab" = 97 * 31 + 98 = 3105
        assert_eq!(npc_hash("a"), 97.0);
        assert_eq!(npc_hash("ab"), 3105.0);
    }

    #[test]
    fn hash_wraps_at_32_bits() {
        let long = "x".repeat(20);
        let h = npc_hash(&long);
        assert!((0.0..4294967296.0).contains(&h));
    }

    #[test]
    fn share_decides_availability_for_a_key() {
        let key = "npc:5";
        let pick = npc_hash(key) % 100.0;
        assert!(npc_available(key, (pick + 1.0) / 100.0));
        assert!(!npc_available(key, pick / 100.0));
    }

    #[test]
    fn merge_keeps_the_lower_share() {
        assert_eq!(merge_availability(0.5, 0.3), 0.3);
        assert_eq!(merge_availability(0.2, 0.9), 0.2);
        assert!(merge_availability(0.5, f64::NAN).is_nan());
    }

    #[test]
    fn nan_share_is_never_available() {
        assert!(!npc_available("npc:5", f64::NAN));
    }
}

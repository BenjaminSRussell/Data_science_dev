//! NPC image selection rules (src/js/utils/NPCImageMapper.js): the deterministic string
//! hash, the image variant (0-9) and the placeholder colour. JS keeps the explicit-image
//! and known-id lookups, the type-to-category lookup (a plain-object lookup, prototype keys
//! included), the missing-asset check and the SVG text.
//!
//! Strings come in as UTF-16 code units, the units `charCodeAt` reads, so lone surrogates
//! hash as in JS.

/// Placeholder colours, in the original order.
pub const PLACEHOLDER_COLORS: [&str; 7] = [
    "#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899", "#6366f1",
];

/// simpleHash: `hash = ((hash << 5) - hash) + char`, truncated to int32 each step
/// (`hash & hash`), then `Math.abs`. The result is in 0..=2^31, so it is returned as f64.
pub fn simple_hash(units: &[u16]) -> f64 {
    let mut hash: i32 = 0;
    for &c in units {
        let shifted = hash.wrapping_shl(5) as i64;
        hash = (shifted - hash as i64 + c as i64) as i32;
    }
    (hash as f64).abs()
}

/// generateImagePath's variant: `hash % 10`.
pub fn image_variant(units: &[u16]) -> u8 {
    (simple_hash(units) % 10.0) as u8
}

/// generateSVGPlaceholder's colour: `colors[hash % colors.length]`.
pub fn placeholder_color(units: &[u16]) -> &'static str {
    PLACEHOLDER_COLORS[(simple_hash(units) % PLACEHOLDER_COLORS.len() as f64) as usize]
}

use wasm_bindgen::prelude::*;

#[wasm_bindgen(js_name = npcImageVariant)]
pub fn npc_image_variant_wasm(units: &[u16]) -> u8 {
    image_variant(units)
}

#[wasm_bindgen(js_name = npcPlaceholderColor)]
pub fn npc_placeholder_color_wasm(units: &[u16]) -> String {
    placeholder_color(units).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn u(s: &str) -> Vec<u16> {
        s.encode_utf16().collect()
    }

    #[test]
    fn hash_matches_java_style_string_hash() {
        // The same recurrence as Java's String.hashCode (31 * h + c, int32).
        assert_eq!(simple_hash(&u("")), 0.0);
        assert_eq!(simple_hash(&u("a")), 97.0);
        assert_eq!(simple_hash(&u("hello")), 99162322.0);
        // "polygenelubricants" hashes to i32::MIN in Java; Math.abs gives 2^31.
        assert_eq!(simple_hash(&u("polygenelubricants")), 2147483648.0);
    }

    #[test]
    fn negative_hashes_are_made_positive() {
        // "Aa Bb Cc mentor" style inputs overflow; the result is never negative.
        let h = simple_hash(&u("alex_riveramentorcalm and very long personality text"));
        assert!(h >= 0.0);
    }

    #[test]
    fn variant_and_colour_follow_the_hash() {
        let name = u("hello");
        assert_eq!(image_variant(&name), 2); // 99162322 % 10
        assert_eq!(placeholder_color(&name), PLACEHOLDER_COLORS[99162322 % 7]);
        // i32::MIN case: 2147483648 % 10 = 8.
        assert_eq!(image_variant(&u("polygenelubricants")), 8);
    }

    #[test]
    fn lone_surrogates_hash_as_code_units() {
        assert_eq!(simple_hash(&[0xD800]), 0xD800 as f64);
    }
}

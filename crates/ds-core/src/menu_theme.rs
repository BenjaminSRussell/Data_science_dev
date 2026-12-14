//! Menu theme unlock and auto-select rules (src/js/game/MenuThemeSystem.js `meetsRequirement`
//! and `getThemeForGameState`).
//!
//! A requirement is four numbers in the order of [`REQUIREMENT_KEYS`]. The JS wrapper does the
//! coercion: the player's values are `Number(x) || 0` (so never NaN), a missing requirement
//! field is `-Infinity` (always met), and a present one is `Number(req[key])` (NaN never met).
//! Theme data, the priority list, DOM painting and localStorage stay in JS.

use wasm_bindgen::prelude::*;

/// Game-state fields a requirement can name, in the order the JS checks them.
pub const REQUIREMENT_KEYS: [&str; 4] = ["rankIndex", "tasksCompleted", "reputation", "money"];

/// Whether every player value meets its requirement (`have >= need`, as the JS `>=`).
pub fn meets_requirement(have: &[f64], need: &[f64]) -> bool {
    have.iter().zip(need).all(|(h, n)| h >= n)
}

/// Auto-select: the first theme, in priority order, that is unlocked and whose requirement the
/// player meets. `needs` holds one requirement (`have.len()` numbers) per theme; rows of locked
/// themes are ignored. `None` means fall back to the starter theme.
pub fn pick_theme(unlocked: &[bool], have: &[f64], needs: &[f64]) -> Option<usize> {
    let width = have.len();
    for (i, &open) in unlocked.iter().enumerate() {
        let need = needs.get(i * width..(i + 1) * width);
        if open && need.is_some_and(|need| meets_requirement(have, need)) {
            return Some(i);
        }
    }
    None
}

#[wasm_bindgen(js_name = menuThemeMeetsRequirement)]
pub fn menu_theme_meets_requirement_wasm(have: &[f64], need: &[f64]) -> bool {
    meets_requirement(have, need)
}

/// `unlocked` is 0 or 1 per theme in priority order. Returns the theme's index, or -1.
#[wasm_bindgen(js_name = menuThemePick)]
pub fn menu_theme_pick_wasm(unlocked: &[u8], have: &[f64], needs: &[f64]) -> i32 {
    let open: Vec<bool> = unlocked.iter().map(|&u| u != 0).collect();
    pick_theme(&open, have, needs).map_or(-1, |i| i as i32)
}

#[cfg(test)]
mod tests {
    use super::*;

    const ANY: f64 = f64::NEG_INFINITY;

    #[test]
    fn meets_every_field() {
        assert!(meets_requirement(&[3.0, 0.0, 0.0, 100.0], &[3.0, ANY, ANY, 100.0]));
        assert!(!meets_requirement(&[3.0, 0.0, 0.0, 50.0], &[3.0, ANY, ANY, 100.0]));
        assert!(meets_requirement(&[0.0; 4], &[ANY; 4]));
    }

    #[test]
    fn nan_requirement_is_never_met() {
        assert!(!meets_requirement(&[1e9, 0.0, 0.0, 0.0], &[f64::NAN, ANY, ANY, ANY]));
    }

    #[test]
    fn picks_first_unlocked_that_meets() {
        // executive (rank 5), corporate (rank 3), starter (none)
        let needs = [5.0, ANY, ANY, ANY, 3.0, ANY, ANY, ANY, ANY, ANY, ANY, ANY];
        let have = [4.0, 0.0, 0.0, 0.0];
        assert_eq!(pick_theme(&[true, true, true], &have, &needs), Some(1));
        assert_eq!(pick_theme(&[true, false, true], &have, &needs), Some(2));
        assert_eq!(pick_theme(&[true, true, true], &[5.0, 0.0, 0.0, 0.0], &needs), Some(0));
        assert_eq!(pick_theme(&[false, false, false], &have, &needs), None);
    }

    #[test]
    fn short_needs_row_is_not_met() {
        assert_eq!(pick_theme(&[true], &[1.0, 0.0, 0.0, 0.0], &[ANY, ANY]), None);
    }
}

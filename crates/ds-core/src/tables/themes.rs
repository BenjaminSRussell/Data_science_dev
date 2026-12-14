//! Table from `src/js/data/themes.js` (data tier): `SCREEN_THEMES`, an object keyed
//! by screen id. Kept as an ordered list of (key, theme) and serialized as a map,
//! so the JS object gets its keys in the original order.

use serde::ser::{Serialize, SerializeMap, Serializer};
use wasm_bindgen::prelude::*;

#[derive(serde::Serialize)]
pub struct ScreenTheme {
    pub primary: &'static str,
    pub secondary: &'static str,
    pub accent: &'static str,
    pub gradient: &'static str,
}

/// Ordered key/value entries that serialize as one plain JS object.
pub struct ScreenThemes(pub &'static [(&'static str, ScreenTheme)]);

impl Serialize for ScreenThemes {
    fn serialize<S: Serializer>(&self, s: S) -> Result<S::Ok, S::Error> {
        let mut map = s.serialize_map(Some(self.0.len()))?;
        for (k, v) in self.0 {
            map.serialize_entry(k, v)?;
        }
        map.end()
    }
}

const SLATE: &str = "linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #0f172a 100%)";
const INDIGO: &str = "linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #1e1b4b 100%)";
const STONE: &str = "linear-gradient(135deg, #1c1917 0%, #292524 50%, #1c1917 100%)";
const NEWS: &str = "linear-gradient(135deg, #1e293b 0%, #334155 50%, #1e293b 100%)";
const JAIL: &str = "linear-gradient(135deg, #2c3e50 0%, #34495e 50%, #2c3e50 100%)";

const fn t(
    primary: &'static str,
    secondary: &'static str,
    accent: &'static str,
    gradient: &'static str,
) -> ScreenTheme {
    ScreenTheme {
        primary,
        secondary,
        accent,
        gradient,
    }
}

pub static SCREEN_THEMES: ScreenThemes = ScreenThemes(&[
    ("screen-menu", t("#0f172a", "#1e293b", "#8b5cf6", SLATE)),
    ("screen-game", t("#0f172a", "#1e293b", "#34d399", SLATE)),
    ("screen-chart-studio", t("#1e1b4b", "#312e81", "#a78bfa", INDIGO)),
    ("screen-shop", t("#1c1917", "#292524", "#fbbf24", STONE)),
    ("screen-map", t("#0f172a", "#1e293b", "#8b5cf6", SLATE)),
    ("screen-relationships", t("#1e1b4b", "#312e81", "#f472b6", INDIGO)),
    ("screen-stats", t("#0f172a", "#1e293b", "#34d399", SLATE)),
    ("screen-bank", t("#1c1917", "#292524", "#fbbf24", STONE)),
    ("screen-newspaper", t("#1e293b", "#334155", "#f472b6", NEWS)),
    ("screen-career", t("#0f172a", "#1e293b", "#3b82f6", SLATE)),
    ("screen-clients", t("#0f172a", "#1e293b", "#3b82f6", SLATE)),
    ("screen-intro-video", t("#0f172a", "#1e293b", "#06b6d4", SLATE)),
    // The jail's slate colour lives here only; index.html no longer
    // hardcodes a background that this theme wiped (#1732)
    ("screen-jail", t("#2c3e50", "#34495e", "#e74c3c", JAIL)),
    ("screen-library", t("#0f172a", "#1e293b", "#06b6d4", SLATE)),
    ("screen-office", t("#0f172a", "#1e293b", "#3b82f6", SLATE)),
    ("screen-review", t("#0f172a", "#1e293b", "#64748b", SLATE)),
    ("screen-staff", t("#0f172a", "#1e293b", "#3b82f6", SLATE)),
    ("screen-stock-market", t("#1c1917", "#292524", "#f97316", STONE)),
]);

#[wasm_bindgen(js_name = tableScreenThemes)]
pub fn table_screen_themes() -> Result<JsValue, JsValue> {
    super::to_js(&SCREEN_THEMES)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashSet;

    #[test]
    fn count_and_unique_keys() {
        assert_eq!(SCREEN_THEMES.0.len(), 18);
        let keys: HashSet<_> = SCREEN_THEMES.0.iter().map(|(k, _)| *k).collect();
        assert_eq!(keys.len(), 18);
    }

    #[test]
    fn gradients_use_their_own_colours() {
        for (k, v) in SCREEN_THEMES.0 {
            let expect = format!(
                "linear-gradient(135deg, {p} 0%, {s} 50%, {p} 100%)",
                p = v.primary,
                s = v.secondary
            );
            assert_eq!(v.gradient, expect, "{k}");
        }
    }

    #[test]
    fn known_row() {
        let (k, jail) = &SCREEN_THEMES.0[12];
        assert_eq!(*k, "screen-jail");
        assert_eq!(jail.accent, "#e74c3c");
    }
}

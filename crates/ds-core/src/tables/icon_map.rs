//! Table from `src/js/utils/IconMapper.js` (data tier): emoji to text icon labels.
//!
//! Keys are emoji, so the table is a list of pairs serialized as one plain JS
//! object (key order kept; no key is an array index, so JS keeps insertion order).
//! `getTextIcon` still reads it with `ICON_MAP[emoji]`, so inherited keys such as
//! `constructor` behave as before. `TEXT_LABELS` and the functions stay in JS.

use serde::ser::{Serialize, SerializeMap, Serializer};
use wasm_bindgen::prelude::*;

/// An ordered emoji-to-label table that serializes as a JS object.
pub struct IconMap(pub &'static [(&'static str, &'static str)]);

impl Serialize for IconMap {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        let mut map = serializer.serialize_map(Some(self.0.len()))?;
        for (k, v) in self.0 {
            map.serialize_entry(k, v)?;
        }
        map.end()
    }
}

/// `ICON_MAP`, in the JS key order. Escapes match the JS source.
pub const ICON_MAP: &[(&str, &str)] = &[
    // Professors/Teachers
    ("\u{1F393}", "Prof"), // graduation cap
    ("\u{1F3EB}", "Prof"), // school
    // Business/Professional
    ("\u{1F4BC}", "Biz"),    // briefcase
    ("\u{1F454}", "Exec"),   // necktie
    ("\u{1F4C8}", "Invest"), // chart increasing
    ("\u{1F3E2}", "Corp"),   // office building
    // Tech/Development
    ("\u{1F4BB}", "Dev"),  // laptop
    ("\u{1F5A5}", "Dev"),  // desktop
    ("\u{2328}", "Dev"),   // keyboard
    ("\u{1F50C}", "Tech"), // electric plug
    ("\u{2699}", "Tech"),  // gear
    // Science/Research
    ("\u{1F52C}", "Sci"), // microscope
    ("\u{1F9EA}", "Sci"), // test tube
    // Food/Service
    ("\u{1F373}", "Chef"), // cooking
    ("\u{1F372}", "Chef"), // pot of food
    ("\u{1F33F}", "Grow"), // herb
    // Fitness/Health
    ("\u{1F3CB}", "Fit"),    // person lifting weights
    ("\u{1F3E5}", "Health"), // hospital
    // Social/Relationships
    ("\u{1F4DA}", "Book"),   // books
    ("\u{1F48E}", "Lux"),    // gem
    ("\u{1F3A8}", "Art"),    // palette
    ("\u{1F91D}", "Social"), // handshake
    // Criminal/Shady
    ("\u{1F988}", "Shark"),  // shark
    ("\u{1F4B0}", "Broker"), // money bag
    ("\u{1F575}", "Shadow"), // detective
    // Rivals/Competition
    ("\u{1F3C6}", "Rival"),   // trophy
    ("\u{1F3C1}", "Compete"), // chequered flag
    ("\u{1F94A}", "Fight"),   // boxing glove
    // Authority
    ("\u{1F575}\u{FE0F}", "Agent"), // detective emoji presentation
    ("\u{2696}", "Judge"),          // scales
    ("\u{1F6E1}", "Shield"),        // shield
    // Other
    ("\u{1F680}", "Startup"), // rocket
    ("\u{1F4B5}", "Money"),   // dollar
    ("\u{1F4B8}", "VC"),      // money with wings
    ("\u{1F4D6}", "Read"),    // open book
];

/// `ICON_MAP` as a plain JS object.
#[wasm_bindgen(js_name = tableIconMap)]
pub fn table_icon_map() -> Result<JsValue, JsValue> {
    super::to_js(&IconMap(ICON_MAP))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashSet;

    #[test]
    fn thirty_five_unique_keys() {
        assert_eq!(ICON_MAP.len(), 35);
        let keys: HashSet<_> = ICON_MAP.iter().map(|(k, _)| *k).collect();
        assert_eq!(keys.len(), 35);
    }

    #[test]
    fn known_rows() {
        assert_eq!(ICON_MAP[0], ("\u{1F393}", "Prof"));
        let agent = ICON_MAP.iter().find(|(k, _)| *k == "\u{1F575}\u{FE0F}");
        assert_eq!(agent.map(|(_, v)| *v), Some("Agent"));
        assert_eq!(ICON_MAP[34], ("\u{1F4D6}", "Read"));
    }
}

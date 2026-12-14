//! Background selection rules for src/js/game/LocationBackgroundSystem.js getBackground.
//!
//! The gradient strings stay in the JS table (`this.backgrounds`), and so do the property
//! lookups and the `||` chain, because they follow JS property semantics (prototype keys,
//! truthiness). This module owns the rules: which category a location type borrows, which
//! variant a housing or office level picks, and the precedence of variants per location.
//!
//! A plan is a list of variant keys to try in order; the first truthy one wins and the last
//! is returned whatever it is, as in `a || b || c`. Tokens starting with `@` stand for values
//! the JS side supplies: `@time` (time of day), `@weather`, `@first` (first value of the
//! category), `@housing` and `@office` (the level variant, from `home_variant` and
//! `office_variant`, read from the home or office table rather than the category).

/// Category a location type borrows when the location id has no backgrounds of its own.
pub fn type_category(location_type: &str) -> Option<&'static str> {
    Some(match location_type {
        "residence" => "home",
        "work" => "office",
        "social" => "coffee_shop",
        "education" => "library",
        "training" => "gym",
        "shop" => "shop",
        "finance" => "finance",
        "government" => "government",
        "shopping" => "shopping",
        "business" => "downtown",
        "elite" => "luxury_district",
        "investment" => "investment",
        _ => return None,
    })
}

/// Home variant for a housing level (`getHomeBackground`); anything else is the apartment.
pub fn home_variant(level: Option<&str>) -> &'static str {
    match level {
        Some("mansion") => "mansion",
        Some("house") => "house",
        Some("condo") => "condo",
        _ => "apartment",
    }
}

/// Office variant for an office level (`getOfficeBackground`); anything else is small.
pub fn office_variant(level: Option<&str>) -> &'static str {
    match level {
        Some("executive") => "executive",
        Some("large") => "large",
        Some("medium") => "medium",
        _ => "small",
    }
}

/// Variant precedence for a location id. `None` is a non-string id, which never matches
/// the special locations (the JS compares with `===`).
pub fn plan(location_id: Option<&str>) -> &'static [&'static str] {
    match location_id {
        Some("home") => &["@housing"],
        Some("coffee_shop") => &["@time", "morning"],
        Some("office") => &["@office"],
        Some("downtown") => &["@weather", "@time", "day"],
        _ => &["@time", "default", "@first"],
    }
}

use wasm_bindgen::prelude::*;

#[wasm_bindgen(js_name = locationTypeCategory)]
pub fn wasm_type_category(location_type: &str) -> Option<String> {
    type_category(location_type).map(str::to_string)
}

#[wasm_bindgen(js_name = locationHomeVariant)]
pub fn wasm_home_variant(level: Option<String>) -> String {
    home_variant(level.as_deref()).to_string()
}

#[wasm_bindgen(js_name = locationOfficeVariant)]
pub fn wasm_office_variant(level: Option<String>) -> String {
    office_variant(level.as_deref()).to_string()
}

#[wasm_bindgen(js_name = locationBackgroundPlan)]
pub fn wasm_plan(location_id: Option<String>) -> Vec<String> {
    plan(location_id.as_deref()).iter().map(|s| s.to_string()).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn types_map_to_categories() {
        assert_eq!(type_category("residence"), Some("home"));
        assert_eq!(type_category("business"), Some("downtown"));
        assert_eq!(type_category("elite"), Some("luxury_district"));
        assert_eq!(type_category("investment"), Some("investment"));
        assert_eq!(type_category("unknown"), None);
        assert_eq!(type_category(""), None);
        assert_eq!(type_category("constructor"), None);
    }

    #[test]
    fn levels_pick_variants_with_defaults() {
        assert_eq!(home_variant(Some("mansion")), "mansion");
        assert_eq!(home_variant(Some("condo")), "condo");
        assert_eq!(home_variant(Some("Mansion")), "apartment");
        assert_eq!(home_variant(None), "apartment");
        assert_eq!(office_variant(Some("executive")), "executive");
        assert_eq!(office_variant(Some("medium")), "medium");
        assert_eq!(office_variant(Some("")), "small");
        assert_eq!(office_variant(None), "small");
    }

    #[test]
    fn plans_follow_location_rules() {
        assert_eq!(plan(Some("home")), &["@housing"]);
        assert_eq!(plan(Some("office")), &["@office"]);
        assert_eq!(plan(Some("coffee_shop")), &["@time", "morning"]);
        assert_eq!(plan(Some("downtown")), &["@weather", "@time", "day"]);
        assert_eq!(plan(Some("library")), &["@time", "default", "@first"]);
        assert_eq!(plan(None), &["@time", "default", "@first"]);
    }
}

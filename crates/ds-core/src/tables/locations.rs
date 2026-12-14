//! Tables from `src/js/data/locations.js` (data tier): office locations, time-of-day
//! bands, weather effects, desk items and office events. Fields are in JS key order.

use serde::Serialize;
use wasm_bindgen::prelude::*;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OfficeLocation {
    pub id: &'static str,
    pub name: &'static str,
    pub description: &'static str,
    pub rank_required: u32,
    pub background: &'static str,
    pub ambiance: &'static str,
    pub elements: &'static [&'static str],
    pub unlock_message: &'static str,
    /// Only the visitable shops have `hidden: true`; offices leave the key out.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub hidden: Option<bool>,
}

#[allow(clippy::too_many_arguments)]
const fn loc(
    id: &'static str,
    name: &'static str,
    description: &'static str,
    rank_required: u32,
    background: &'static str,
    ambiance: &'static str,
    elements: &'static [&'static str],
    unlock_message: &'static str,
    hidden: Option<bool>,
) -> OfficeLocation {
    OfficeLocation {
        id,
        name,
        description,
        rank_required,
        background,
        ambiance,
        elements,
        unlock_message,
        hidden,
    }
}

pub static OFFICE_LOCATIONS: [OfficeLocation; 10] = [
    loc(
        "home_office",
        "Home Office",
        "Your humble beginnings - a desk in your apartment",
        0,
        "url(\"/assets/backgrounds/locations/home.png\")",
        "🏠",
        &["💻", "☕", "📚", "🪴"],
        "Welcome to your home office! Time to start your data science journey.",
        None,
    ),
    loc(
        "startup_office",
        "Startup Bullpen",
        "An open floor plan at a fast-moving startup",
        1,
        "url(\"/assets/backgrounds/locations/tech_hub.png\")",
        "🚀",
        &["⌨️", "🎧", "📊", "🍕"],
        "You've joined a startup! The energy is electric.",
        None,
    ),
    loc(
        "corporate_floor",
        "Corporate Tower",
        "A sleek office in a downtown high-rise",
        3,
        "url(\"/assets/backgrounds/locations/office.png\")",
        "🏢",
        &["🖥️", "📁", "🖊️", "🌆"],
        "Welcome to the big leagues - corner office views await!",
        None,
    ),
    loc(
        "innovation_lab",
        "Innovation Lab",
        "A cutting-edge R&D facility",
        5,
        "url(\"/assets/backgrounds/locations/tech_hub.png\")",
        "🔬",
        &["🧪", "🤖", "📡", "💡"],
        "You've made it to the Innovation Lab - where data dreams come true!",
        None,
    ),
    loc(
        "executive_suite",
        "Executive Suite",
        "The penthouse office with a view of the city",
        6,
        "url(\"/assets/backgrounds/locations/downtown.png\")",
        "👔",
        &["🥂", "🏆", "📜", "🌃"],
        "You've reached the top! The C-Suite is yours.",
        None,
    ),
    // Visitable shop, not an office: renders in shop mode with its own
    // theme instead of falling back to Home Office (#2432)
    loc(
        "coffee_shop",
        "Coffee Shop",
        "Grab coffee, meet people, boost focus.",
        0,
        "linear-gradient(180deg, #d7b899 0%, #6f4e37 100%)",
        "",
        &[],
        "",
        Some(true),
    ),
    loc(
        "donut_shop",
        "Donut Delights",
        "Fresh donuts and coffee available 24/7",
        0,
        "linear-gradient(180deg, #ffeaa7 0%, #ff7675 100%)",
        "🍩",
        &["🍩", "☕", "🧁", "😋"],
        "",
        Some(true),
    ),
    loc(
        "bagel_shop",
        "Bagel Bros",
        "New York style bagels",
        0,
        "linear-gradient(180deg, #fab1a0 0%, #e17055 100%)",
        "🥯",
        &["🥯", "🧀", "☕", "📰"],
        "",
        Some(true),
    ),
    loc(
        "flower_store",
        "Bloom & Grow",
        "A fragrant oasis in the city",
        0,
        "linear-gradient(180deg, #55efc4 0%, #00b894 100%)",
        "🌸",
        &["🌹", "🌻", "🪴", "🎀"],
        "",
        Some(true),
    ),
    // Visitable office, not a workplace: buy_property lives on its buttons (#2009)
    loc(
        "real_estate",
        "Property Investments",
        "Buy a bigger home. Your home screen changes with it.",
        0,
        "url(\"/assets/backgrounds/locations/real_estate.png\")",
        "",
        &[],
        "",
        Some(true),
    ),
];

#[derive(Serialize)]
pub struct TimeOfDay {
    pub id: &'static str,
    pub name: &'static str,
    pub hours: &'static [u32],
    pub overlay: &'static str,
    pub icon: &'static str,
    pub greeting: &'static str,
}

pub static TIME_OF_DAY: [TimeOfDay; 4] = [
    TimeOfDay {
        id: "morning",
        name: "Morning",
        hours: &[6, 7, 8, 9, 10, 11],
        overlay: "rgba(255, 200, 150, 0.05)",
        icon: "🌅",
        greeting: "Good morning! Ready to tackle some data?",
    },
    TimeOfDay {
        id: "afternoon",
        name: "Afternoon",
        hours: &[12, 13, 14, 15, 16, 17],
        overlay: "rgba(255, 255, 255, 0.02)",
        icon: "☀️",
        greeting: "Afternoon productivity boost incoming!",
    },
    TimeOfDay {
        id: "evening",
        name: "Evening",
        // 21:00 is the night slot, like TimeManager's phases (#924)
        hours: &[18, 19, 20],
        overlay: "rgba(100, 100, 200, 0.08)",
        icon: "🌆",
        greeting: "Evening crunch time - let's finish strong!",
    },
    TimeOfDay {
        id: "night",
        name: "Late Night",
        hours: &[21, 22, 23, 0, 1, 2, 3, 4, 5],
        overlay: "rgba(20, 20, 60, 0.15)",
        icon: "🌙",
        greeting: "Burning the midnight oil? Respect! ",
    },
];

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WeatherEffect {
    pub id: &'static str,
    pub name: &'static str,
    pub weight: u32,
    pub css_class: &'static str,
    pub icon: &'static str,
}

pub static WEATHER_EFFECTS: [WeatherEffect; 4] = [
    WeatherEffect {
        id: "clear",
        name: "Clear",
        weight: 50,
        css_class: "weather-clear",
        icon: "☀️",
    },
    WeatherEffect {
        id: "cloudy",
        name: "Cloudy",
        weight: 25,
        css_class: "weather-cloudy",
        icon: "☁️",
    },
    WeatherEffect {
        id: "rainy",
        name: "Rainy",
        weight: 15,
        css_class: "weather-rainy",
        icon: "🌧️",
    },
    WeatherEffect {
        id: "snowy",
        name: "Snowy",
        weight: 10,
        css_class: "weather-snowy",
        icon: "❄️",
    },
];

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeskItem {
    pub id: &'static str,
    pub name: &'static str,
    pub icon: &'static str,
    pub unlocked_after: u32,
}

const fn desk(id: &'static str, name: &'static str, icon: &'static str, unlocked_after: u32) -> DeskItem {
    DeskItem {
        id,
        name,
        icon,
        unlocked_after,
    }
}

pub static DESK_ITEMS: [DeskItem; 8] = [
    desk("coffee_mug", "Coffee Mug", "☕", 0),
    desk("plant", "Desk Plant", "🪴", 2),
    desk("trophy", "Small Trophy", "🏆", 5),
    desk("photo_frame", "Photo Frame", "🖼️", 3),
    desk("stress_ball", "Stress Ball", "⚾", 1),
    desk("gold_trophy", "Gold Trophy", "🥇", 10),
    desk("globe", "World Globe", "🌍", 15),
    desk("diploma", "Framed Diploma", "🎓", 7),
];

#[derive(Serialize)]
pub struct OfficeEvent {
    pub id: &'static str,
    pub name: &'static str,
    pub description: &'static str,
    pub effect: &'static str,
    pub icon: &'static str,
    pub duration: u32,
}

pub static OFFICE_EVENTS: [OfficeEvent; 4] = [
    OfficeEvent {
        id: "coffee_break",
        name: "Coffee Break",
        description: "Someone brought donuts! ",
        effect: "mood_boost",
        icon: "🍩",
        duration: 60000,
    },
    OfficeEvent {
        id: "meeting",
        name: "Team Meeting",
        description: "Quick standup - stay focused!",
        effect: "time_pressure",
        icon: "📋",
        duration: 30000,
    },
    OfficeEvent {
        id: "praise",
        name: "Public Praise",
        description: "Your last chart was mentioned in the all-hands!",
        effect: "rep_boost",
        icon: "⭐",
        duration: 45000,
    },
    OfficeEvent {
        id: "deadline",
        name: "Urgent Deadline",
        description: "The CEO needs this ASAP!",
        effect: "bonus_reward",
        icon: "⏰",
        duration: 120000,
    },
];

#[wasm_bindgen(js_name = tableOfficeLocations)]
pub fn table_office_locations() -> Result<JsValue, JsValue> {
    super::to_js(&OFFICE_LOCATIONS)
}

#[wasm_bindgen(js_name = tableTimeOfDay)]
pub fn table_time_of_day() -> Result<JsValue, JsValue> {
    super::to_js(&TIME_OF_DAY)
}

#[wasm_bindgen(js_name = tableWeatherEffects)]
pub fn table_weather_effects() -> Result<JsValue, JsValue> {
    super::to_js(&WEATHER_EFFECTS)
}

#[wasm_bindgen(js_name = tableDeskItems)]
pub fn table_desk_items() -> Result<JsValue, JsValue> {
    super::to_js(&DESK_ITEMS)
}

#[wasm_bindgen(js_name = tableOfficeEvents)]
pub fn table_office_events() -> Result<JsValue, JsValue> {
    super::to_js(&OFFICE_EVENTS)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashSet;

    fn unique(ids: impl Iterator<Item = &'static str>) -> bool {
        let v: Vec<_> = ids.collect();
        v.iter().collect::<HashSet<_>>().len() == v.len()
    }

    #[test]
    fn ids_are_unique() {
        assert!(unique(OFFICE_LOCATIONS.iter().map(|l| l.id)));
        assert!(unique(TIME_OF_DAY.iter().map(|t| t.id)));
        assert!(unique(WEATHER_EFFECTS.iter().map(|w| w.id)));
        assert!(unique(DESK_ITEMS.iter().map(|d| d.id)));
        assert!(unique(OFFICE_EVENTS.iter().map(|e| e.id)));
    }

    #[test]
    fn hidden_only_on_shops() {
        let hidden: Vec<_> = OFFICE_LOCATIONS
            .iter()
            .filter(|l| l.hidden == Some(true))
            .map(|l| l.id)
            .collect();
        assert_eq!(
            hidden,
            ["coffee_shop", "donut_shop", "bagel_shop", "flower_store", "real_estate"]
        );
        assert!(OFFICE_LOCATIONS[..5].iter().all(|l| l.hidden.is_none()));
    }

    #[test]
    fn time_bands_cover_every_hour_once() {
        let mut all: Vec<u32> = TIME_OF_DAY.iter().flat_map(|t| t.hours.iter().copied()).collect();
        all.sort_unstable();
        assert_eq!(all, (0..24).collect::<Vec<_>>());
    }

    #[test]
    fn known_rows() {
        assert_eq!(OFFICE_LOCATIONS[2].rank_required, 3);
        assert_eq!(WEATHER_EFFECTS.iter().map(|w| w.weight).sum::<u32>(), 100);
        assert_eq!(DESK_ITEMS[6].unlocked_after, 15);
        assert_eq!(OFFICE_EVENTS[3].duration, 120000);
    }
}

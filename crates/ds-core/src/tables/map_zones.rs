//! Tables from `src/js/data/mapZones.js` (data tier): the zone type names and the zone
//! definitions that partition the 30x30 city grid. The lookup functions (getZoneById,
//! getZonesByType, getZoneAt, getAllZones) stay in JS and read the built table.

use serde::Serialize;
use wasm_bindgen::prelude::*;

#[derive(Serialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub struct ZoneTypes {
    pub residential: &'static str,
    pub commercial: &'static str,
    pub industrial: &'static str,
    pub education: &'static str,
    pub finance: &'static str,
    pub government: &'static str,
    pub park: &'static str,
    pub mixed: &'static str,
}

pub const ZONE_TYPES: ZoneTypes = ZoneTypes {
    residential: "residential",
    commercial: "commercial",
    industrial: "industrial",
    education: "education",
    finance: "finance",
    government: "government",
    park: "park",
    mixed: "mixed",
};

/// Inclusive grid-cell bounds, keys `minX, maxX, minY, maxY` in that order.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ZoneBounds {
    pub min_x: u32,
    pub max_x: u32,
    pub min_y: u32,
    pub max_y: u32,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ZoneDefinition {
    pub id: &'static str,
    pub name: &'static str,
    #[serde(rename = "type")]
    pub zone_type: &'static str,
    pub bounds: ZoneBounds,
    pub color: &'static str,
    pub background_color: &'static str,
    pub border_color: &'static str,
    pub description: &'static str,
}

#[allow(clippy::too_many_arguments)]
const fn zone(
    id: &'static str,
    name: &'static str,
    zone_type: &'static str,
    (min_x, max_x, min_y, max_y): (u32, u32, u32, u32),
    color: &'static str,
    background_color: &'static str,
    border_color: &'static str,
    description: &'static str,
) -> ZoneDefinition {
    ZoneDefinition {
        id,
        name,
        zone_type,
        bounds: ZoneBounds {
            min_x,
            max_x,
            min_y,
            max_y,
        },
        color,
        background_color,
        border_color,
        description,
    }
}

// The zones partition the 30x30 grid (0..29 on both axes): every cell
// belongs to exactly one zone, so getZoneAt() never depends on array order
// (#77) and every WorldMap location resolves to a zone (#1927).
pub static ZONE_DEFINITIONS: [ZoneDefinition; 11] = [
    zone(
        "residential_central",
        "Central Residential",
        ZONE_TYPES.residential,
        (10, 19, 18, 29),
        "#4a5568",
        "rgba(74, 85, 104, 0.1)",
        "rgba(74, 85, 104, 0.3)",
        "Residential area with apartments and houses",
    ),
    zone(
        "residential_north",
        "North Residential",
        ZONE_TYPES.residential,
        (0, 8, 0, 9),
        "#4a5568",
        "rgba(74, 85, 104, 0.1)",
        "rgba(74, 85, 104, 0.3)",
        "Quiet residential neighborhood",
    ),
    zone(
        "commercial_downtown",
        "Downtown Commercial",
        ZONE_TYPES.commercial,
        (10, 19, 10, 17),
        "#f59e0b",
        "rgba(245, 158, 11, 0.1)",
        "rgba(245, 158, 11, 0.3)",
        "Main shopping and business district",
    ),
    zone(
        "commercial_strip",
        "Commercial Strip",
        ZONE_TYPES.commercial,
        (5, 9, 10, 20),
        "#f59e0b",
        "rgba(245, 158, 11, 0.1)",
        "rgba(245, 158, 11, 0.3)",
        "Local shops and services",
    ),
    zone(
        "education_campus",
        "Education Campus",
        ZONE_TYPES.education,
        (20, 29, 5, 12),
        "#8b5cf6",
        "rgba(139, 92, 246, 0.1)",
        "rgba(139, 92, 246, 0.3)",
        "University and library district",
    ),
    zone(
        "finance_district",
        "Financial District",
        ZONE_TYPES.finance,
        (9, 19, 5, 9),
        "#10b981",
        "rgba(16, 185, 129, 0.1)",
        "rgba(16, 185, 129, 0.3)",
        "Banks and financial institutions",
    ),
    zone(
        "government_center",
        "Government Center",
        ZONE_TYPES.government,
        (9, 29, 0, 4),
        "#607d8b",
        "rgba(96, 125, 139, 0.1)",
        "rgba(96, 125, 139, 0.3)",
        "City hall and government buildings",
    ),
    zone(
        "park_central",
        "Central Park",
        ZONE_TYPES.park,
        (0, 9, 21, 29),
        "#22c55e",
        "rgba(34, 197, 94, 0.15)",
        "rgba(34, 197, 94, 0.4)",
        "Public park and recreation area",
    ),
    zone(
        "park_north",
        "North Park",
        ZONE_TYPES.park,
        (20, 29, 25, 29),
        "#22c55e",
        "rgba(34, 197, 94, 0.15)",
        "rgba(34, 197, 94, 0.4)",
        "Green space and walking trails",
    ),
    zone(
        "industrial_east",
        "Industrial Zone",
        ZONE_TYPES.industrial,
        (20, 29, 13, 24),
        "#64748b",
        "rgba(100, 116, 139, 0.1)",
        "rgba(100, 116, 139, 0.3)",
        "Warehouses and industrial facilities",
    ),
    zone(
        "mixed_west",
        "Mixed Use",
        ZONE_TYPES.mixed,
        (0, 4, 10, 20),
        "#a78bfa",
        "rgba(167, 139, 250, 0.1)",
        "rgba(167, 139, 250, 0.3)",
        "Mixed residential and commercial",
    ),
];

#[wasm_bindgen(js_name = tableZoneTypes)]
pub fn table_zone_types() -> Result<JsValue, JsValue> {
    super::to_js(&ZONE_TYPES)
}

#[wasm_bindgen(js_name = tableZoneDefinitions)]
pub fn table_zone_definitions() -> Result<JsValue, JsValue> {
    super::to_js(&ZONE_DEFINITIONS)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashSet;

    #[test]
    fn eleven_zones_with_unique_ids() {
        assert_eq!(ZONE_DEFINITIONS.len(), 11);
        let ids: HashSet<_> = ZONE_DEFINITIONS.iter().map(|z| z.id).collect();
        assert_eq!(ids.len(), 11);
    }

    #[test]
    fn zones_partition_the_grid() {
        for x in 0..30 {
            for y in 0..30 {
                let hits = ZONE_DEFINITIONS
                    .iter()
                    .filter(|z| {
                        (z.bounds.min_x..=z.bounds.max_x).contains(&x) && (z.bounds.min_y..=z.bounds.max_y).contains(&y)
                    })
                    .count();
                assert_eq!(hits, 1, "cell ({x}, {y})");
            }
        }
    }

    #[test]
    fn known_row() {
        let z = &ZONE_DEFINITIONS[5];
        assert_eq!(z.id, "finance_district");
        assert_eq!(z.zone_type, "finance");
        assert_eq!(
            (z.bounds.min_x, z.bounds.max_x, z.bounds.min_y, z.bounds.max_y),
            (9, 19, 5, 9)
        );
    }
}

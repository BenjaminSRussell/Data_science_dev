//! Static game tables (the data tier): `src/js/data/` and the other plain-data JS files, one module per JS file.
//!
//! Each module holds its table as Rust data with `#[derive(Serialize)]`, fields in the
//! JS key order, and exports a `#[wasm_bindgen]` getter that builds the plain JS
//! object through [`to_js`]. The JS data module calls the getter once at import, so
//! every importer still shares one object, as before.

use serde::Serialize;
use wasm_bindgen::JsValue;

pub mod ai_hardware;
pub mod bosses;
pub mod chart_types;
pub mod comprehensive_tasks;
pub mod dataset_catalog;
pub mod deep_character_stories;
pub mod ethics;
pub mod icon_map;
pub mod library_database;
pub mod locations;
pub mod map_zones;
pub mod project_database;
pub mod ranks;
pub mod relationship_stages;
pub mod rooms;
pub mod shop_items;
pub mod storyline_character_stories;
pub mod tasks;
pub mod themes;
pub mod tycoon;

/// Plain JS objects and arrays (not `Map`), keys in field order, numbers as numbers.
/// `None` fields are left out (use `#[serde(skip_serializing_if = "Option::is_none")]`)
/// unless the JS table has the key with `null`.
pub fn to_js<T: Serialize + ?Sized>(value: &T) -> Result<JsValue, JsValue> {
    let ser = serde_wasm_bindgen::Serializer::json_compatible();
    value.serialize(&ser).map_err(JsValue::from)
}

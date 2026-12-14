//! World map rules (src/js/game/WorldMap.js): the vehicle and unlock gates that decide which
//! locations are reachable, the fallback trip cost when there is no road route, the
//! vehicle-upgrade rule used when buying, the resale price, and the asset-file-safe id check.
//! JS keeps the location and vehicle tables, the caches, the stat lookup, the `Number()`
//! coercion of raw values, and any comparison whose operands are not plain primitives.

/// Access level a location's `requiresVehicle` value demands: bus 1, car 2, luxury car 3,
/// anything else 0 (no gate).
pub fn vehicle_required_level(requires: &str) -> f64 {
    match requires {
        "bus" => 1.0,
        "car" => 2.0,
        "luxury_car" => 3.0,
        _ => 0.0,
    }
}

/// True unless the location needs a vehicle and `access_level < needed`. A NaN access level
/// passes, as `NaN < 2` is false in JS.
pub fn vehicle_gate_ok(requires: &str, access_level: f64) -> bool {
    let needed = vehicle_required_level(requires);
    needed == 0.0 || access_level.is_nan() || access_level >= needed
}

/// Stat gate: fails only when `stat_val < required` (so NaN on either side passes).
pub fn stat_gate_ok(stat_val: f64, required: f64) -> bool {
    stat_val.is_nan() || required.is_nan() || stat_val >= required
}

/// Reputation and money gates: `(value || 0) >= required`, where `value` is already
/// `Number(raw)`. A NaN or missing value counts as 0, and a NaN requirement fails closed.
pub fn meets_minimum(value: f64, required: f64) -> bool {
    let v = if value.is_nan() { 0.0 } else { value };
    v >= required
}

/// Trip cost when the city has no road route: `Math.max(0, Math.ceil(travelTime / speed))`.
pub fn fallback_travel_slots(travel_time: f64, speed: f64) -> f64 {
    crate::js_math::max(0.0, (travel_time / speed).ceil())
}

/// Buying a vehicle switches to it unless it is a downgrade: faster, or as fast with at
/// least the same access level.
pub fn vehicle_upgrade(new_speed: f64, new_access: f64, cur_speed: f64, cur_access: f64) -> bool {
    new_speed > cur_speed || (new_speed == cur_speed && new_access >= cur_access)
}

/// Resale price: half the purchase price, rounded down.
pub fn vehicle_sale_price(price: f64) -> f64 {
    (price * 0.5).floor()
}

/// `/^[a-z0-9_]+$/`: ids that can name an asset file directly.
pub fn is_safe_file_id(id: &str) -> bool {
    !id.is_empty() && id.bytes().all(is_safe_file_byte)
}

fn is_safe_file_byte(b: u8) -> bool {
    b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'_'
}

use wasm_bindgen::prelude::*;

#[wasm_bindgen(js_name = worldMapVehicleGateOk)]
pub fn wasm_vehicle_gate_ok(requires: &str, access_level: f64) -> bool {
    vehicle_gate_ok(requires, access_level)
}

#[wasm_bindgen(js_name = worldMapStatGateOk)]
pub fn wasm_stat_gate_ok(stat_val: f64, required: f64) -> bool {
    stat_gate_ok(stat_val, required)
}

#[wasm_bindgen(js_name = worldMapMeetsMinimum)]
pub fn wasm_meets_minimum(value: f64, required: f64) -> bool {
    meets_minimum(value, required)
}

#[wasm_bindgen(js_name = worldMapFallbackSlots)]
pub fn wasm_fallback_travel_slots(travel_time: f64, speed: f64) -> f64 {
    fallback_travel_slots(travel_time, speed)
}

#[wasm_bindgen(js_name = worldMapVehicleUpgrade)]
pub fn wasm_vehicle_upgrade(new_speed: f64, new_access: f64, cur_speed: f64, cur_access: f64) -> bool {
    vehicle_upgrade(new_speed, new_access, cur_speed, cur_access)
}

#[wasm_bindgen(js_name = worldMapSalePrice)]
pub fn wasm_vehicle_sale_price(price: f64) -> f64 {
    vehicle_sale_price(price)
}

#[wasm_bindgen(js_name = worldMapSafeFileId)]
pub fn wasm_is_safe_file_id(id: &str) -> bool {
    is_safe_file_id(id)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn vehicle_levels() {
        assert_eq!(vehicle_required_level("bus"), 1.0);
        assert_eq!(vehicle_required_level("car"), 2.0);
        assert_eq!(vehicle_required_level("luxury_car"), 3.0);
        assert_eq!(vehicle_required_level("boat"), 0.0);
        assert_eq!(vehicle_required_level(""), 0.0);
        assert_eq!(vehicle_required_level("Car"), 0.0);
    }

    #[test]
    fn vehicle_gate() {
        assert!(vehicle_gate_ok("", 0.0));
        assert!(!vehicle_gate_ok("bus", 0.0));
        assert!(vehicle_gate_ok("bus", 1.0));
        assert!(!vehicle_gate_ok("car", 1.0));
        assert!(vehicle_gate_ok("car", 2.0));
        assert!(!vehicle_gate_ok("luxury_car", 2.0));
        assert!(vehicle_gate_ok("luxury_car", 3.0));
        assert!(vehicle_gate_ok("luxury_car", f64::NAN));
    }

    #[test]
    fn stat_gate() {
        assert!(stat_gate_ok(15.0, 15.0));
        assert!(!stat_gate_ok(14.0, 15.0));
        assert!(stat_gate_ok(f64::NAN, 15.0));
        assert!(stat_gate_ok(0.0, f64::NAN));
    }

    #[test]
    fn minimum_gate_fails_closed() {
        assert!(meets_minimum(1000.0, 1000.0));
        assert!(!meets_minimum(999.0, 1000.0));
        assert!(!meets_minimum(f64::NAN, 1.0));
        assert!(meets_minimum(f64::NAN, -1.0));
        assert!(!meets_minimum(5.0, f64::NAN));
    }

    #[test]
    fn fallback_slots() {
        assert_eq!(fallback_travel_slots(3.0, 2.0), 2.0);
        assert_eq!(fallback_travel_slots(0.0, 1.0), 0.0);
        let z = fallback_travel_slots(-0.5, 1.0);
        assert!(z == 0.0 && z.is_sign_positive());
        assert!(fallback_travel_slots(f64::NAN, 1.0).is_nan());
        assert_eq!(fallback_travel_slots(1.0, 0.0), f64::INFINITY);
    }

    #[test]
    fn upgrade_rule() {
        assert!(vehicle_upgrade(3.0, 2.0, 1.0, 0.0));
        assert!(!vehicle_upgrade(4.0, 2.0, 5.0, 3.0));
        assert!(vehicle_upgrade(5.0, 3.0, 5.0, 2.0));
        assert!(vehicle_upgrade(5.0, 2.0, 5.0, 2.0));
        assert!(!vehicle_upgrade(5.0, 2.0, 5.0, 3.0));
    }

    #[test]
    fn sale_price() {
        assert_eq!(vehicle_sale_price(5000.0), 2500.0);
        assert_eq!(vehicle_sale_price(25.0), 12.0);
        assert_eq!(vehicle_sale_price(-3.0), -2.0);
        assert!(vehicle_sale_price(f64::NAN).is_nan());
    }

    #[test]
    fn safe_file_ids() {
        assert!(is_safe_file_id("tech_hub2"));
        assert!(!is_safe_file_id(""));
        assert!(!is_safe_file_id("Tech"));
        assert!(!is_safe_file_id("a-b"));
        assert!(!is_safe_file_id("a\n"));
        assert!(!is_safe_file_id("caf\u{e9}"));
    }
}

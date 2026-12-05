//! `wasm-bindgen` exports. Thin: argument conversion only, logic lives in
//! the pure modules.

use crate::data_format;
use wasm_bindgen::prelude::*;

/// Crate version, so the browser smoke test can prove the module loaded.
#[wasm_bindgen(js_name = coreVersion)]
pub fn core_version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}

#[wasm_bindgen(js_name = isCurrencyColumn)]
pub fn is_currency_column(name: &str) -> bool {
    data_format::is_currency_column(name)
}

#[wasm_bindgen(js_name = proportionalSplit)]
pub fn proportional_split(weights: &[f64], total: f64) -> Vec<f64> {
    data_format::proportional_split(weights, total)
}

/// `rand` is a JS function returning numbers in `[0, 1)` (Math.random by default).
#[wasm_bindgen(js_name = boundedPartition)]
pub fn bounded_partition(
    n: usize,
    total: f64,
    min: f64,
    max: f64,
    rand: &js_sys::Function,
) -> Result<Vec<f64>, JsValue> {
    let mut err = None;
    let out = data_format::bounded_partition(n, total, min, max, || match rand.call0(&JsValue::NULL) {
        Ok(v) => v.as_f64().unwrap_or(f64::NAN),
        Err(e) => {
            err.get_or_insert(e);
            0.0
        }
    });
    match err {
        Some(e) => Err(e),
        None => Ok(out),
    }
}

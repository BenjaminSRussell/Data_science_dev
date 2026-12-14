//! Table from `src/js/data/ethics.js` (data tier): the shared ethics arc threshold.
//! `ethicsBand()` stays in JS (it is a function, not table data).

use wasm_bindgen::prelude::*;

/// `ETHICS_ARC_THRESHOLD`: 'dark' below -30, 'righteous' above +30.
pub const ETHICS_ARC_THRESHOLD: u32 = 30;

/// `ETHICS_ARC_THRESHOLD` as a JS number.
#[wasm_bindgen(js_name = tableEthics)]
pub fn table_ethics() -> Result<JsValue, JsValue> {
    super::to_js(&ETHICS_ARC_THRESHOLD)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn threshold_is_thirty() {
        assert_eq!(ETHICS_ARC_THRESHOLD, 30);
    }
}

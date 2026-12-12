//! `wasm-bindgen` exports. Thin: argument conversion only, logic lives in
//! the pure modules.

use crate::{bank, data_format};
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

// ---- bank (src/js/game/BankSystem.js) ----

fn bank_op(state: JsValue, op: impl FnOnce(&bank::BankInput) -> bank::Outcome) -> Result<JsValue, JsValue> {
    let input: bank::BankInput = serde_wasm_bindgen::from_value(state)?;
    Ok(serde_wasm_bindgen::to_value(&op(&input))?)
}

fn bank_value(state: JsValue, f: impl FnOnce(&bank::BankInput) -> f64) -> Result<f64, JsValue> {
    let input: bank::BankInput = serde_wasm_bindgen::from_value(state)?;
    Ok(f(&input))
}

#[wasm_bindgen(js_name = bankConstants)]
pub fn bank_constants() -> Vec<f64> {
    vec![
        bank::CREDIT_SCORE_MIN,
        bank::CREDIT_SCORE_MAX,
        bank::DEFAULT_CREDIT_SCORE,
        bank::DEFAULT_AFTER_WEEKS,
    ]
}

#[wasm_bindgen(js_name = bankDeposit)]
pub fn bank_deposit(state: JsValue, amount: f64) -> Result<JsValue, JsValue> {
    bank_op(state, |s| bank::deposit(s, amount))
}

#[wasm_bindgen(js_name = bankWithdraw)]
pub fn bank_withdraw(state: JsValue, amount: f64) -> Result<JsValue, JsValue> {
    bank_op(state, |s| bank::withdraw(s, amount))
}

#[wasm_bindgen(js_name = bankTakeLoan)]
pub fn bank_take_loan(state: JsValue, amount: f64) -> Result<JsValue, JsValue> {
    bank_op(state, |s| bank::take_loan(s, amount))
}

#[wasm_bindgen(js_name = bankRepayLoan)]
pub fn bank_repay_loan(state: JsValue, amount: f64) -> Result<JsValue, JsValue> {
    bank_op(state, |s| bank::repay_loan(s, amount))
}

#[wasm_bindgen(js_name = bankProcessWeeklyInterest)]
pub fn bank_process_weekly_interest(state: JsValue) -> Result<JsValue, JsValue> {
    bank_op(state, bank::process_weekly_interest)
}

#[wasm_bindgen(js_name = bankMaxLoan)]
pub fn bank_max_loan(state: JsValue) -> Result<f64, JsValue> {
    bank_value(state, bank::calculate_max_loan)
}

#[wasm_bindgen(js_name = bankAvailableCredit)]
pub fn bank_available_credit(state: JsValue) -> Result<f64, JsValue> {
    bank_value(state, bank::available_credit)
}

#[wasm_bindgen(js_name = bankAdjustCreditScore)]
pub fn bank_adjust_credit_score(state: JsValue, delta: f64) -> Result<f64, JsValue> {
    bank_value(state, |s| bank::adjust_credit_score(s, delta))
}

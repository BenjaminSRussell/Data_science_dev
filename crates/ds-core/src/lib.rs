//! Game and data logic for Data Science Tycoon.
//!
//! Pure Rust modules hold the logic; `wasm` exposes it to the browser through
//! `wasm-bindgen`. The JS modules under `src/js` call these exports and keep
//! only argument coercion that depends on JS semantics.

pub mod data_format;
mod wasm;

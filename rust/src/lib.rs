//! Rust port of the pure game-logic core that lives unused in `src/cpp`.
//!
//! * [`scorer`] scores a submitted chart (appropriateness, clarity, accuracy)
//!   and maps the 0-100 score onto 1-5 stars.
//! * [`economy`] computes rewards, reputation gains, salary multipliers and
//!   promotion thresholds.

pub mod economy;
pub mod scorer;

pub use economy::Economy;
pub use scorer::Scorer;

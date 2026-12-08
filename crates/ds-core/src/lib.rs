//! Game and data logic for Data Science Tycoon.
//!
//! Pure Rust modules hold the logic; `wasm` exposes it to the browser through
//! `wasm-bindgen`. The JS modules under `src/js` call these exports and keep
//! only argument coercion that depends on JS semantics.

pub mod achievements;
pub mod ai;
pub mod bank;
pub mod boss_difficulty;
pub mod boss_evaluation;
pub mod breakdown_triggers;
pub mod character;
pub mod company_hire_productivity;
pub mod company_productivity;
pub mod company_progress;
pub mod company_salary;
pub mod company_week;
pub mod contract;
pub mod crime;
pub mod crime_paper_gain;
pub mod data_format;
pub mod data_generator;
pub mod day_phase;
pub mod dialogue_compare;
pub mod ecommerce;
pub mod economy;
pub mod economy_system;
pub mod education;
pub mod environment;
pub mod event_calendar;
pub mod event_market;
pub mod event_npc;
pub mod game_state;
pub mod gift_gain;
pub mod hardware;
pub mod heat_meter;
pub mod housing;
pub mod ide_payout;
pub mod issue_xp;
pub mod jealousy;
pub mod jobs;
pub mod js_math;
pub mod legal_system;
pub mod library;
pub mod news;
pub mod numeric_utils;
pub mod player_age;
pub mod portfolio;
pub mod portfolio_profit;
pub mod project;
pub mod rank_progress;
pub mod recent_drop;
pub mod relationship;
pub mod relationship_stage;
pub mod rent_split;
pub mod romance;
pub mod romance_date;
pub mod romance_milestones;
pub mod romance_project;
pub mod scorer;
pub mod std_random;
pub mod stock;
pub mod task_difficulty;
pub mod time;
mod wasm;
pub mod work_feedback;
pub mod work_rewards;
pub mod world_evolution;

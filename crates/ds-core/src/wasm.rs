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

// ---- game core: GameState, DataGenerator, Scorer, Economy, TaskSystem ----
// Same classes and method names as the old Emscripten core's embind API
// (src/cpp/main.cpp, removed), so a JS caller moves over unchanged.

#[wasm_bindgen(js_name = getVersion)]
pub fn get_version() -> String {
    "1.0.0".to_string()
}

#[wasm_bindgen(js_name = initializeWASM)]
pub fn initialize_wasm() -> bool {
    true
}

#[wasm_bindgen(js_name = GameState)]
#[derive(Default)]
pub struct WasmGameState(crate::game_state::GameState);

#[wasm_bindgen(js_class = GameState)]
impl WasmGameState {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self::default()
    }
    #[wasm_bindgen(js_name = getMoney)]
    pub fn get_money(&self) -> i32 {
        self.0.money()
    }
    #[wasm_bindgen(js_name = setMoney)]
    pub fn set_money(&mut self, amount: i32) {
        self.0.set_money(amount);
    }
    #[wasm_bindgen(js_name = addMoney)]
    pub fn add_money(&mut self, amount: i32) {
        self.0.add_money(amount);
    }
    #[wasm_bindgen(js_name = getReputation)]
    pub fn get_reputation(&self) -> i32 {
        self.0.reputation()
    }
    #[wasm_bindgen(js_name = setReputation)]
    pub fn set_reputation(&mut self, amount: i32) {
        self.0.set_reputation(amount);
    }
    #[wasm_bindgen(js_name = addReputation)]
    pub fn add_reputation(&mut self, amount: i32) {
        self.0.add_reputation(amount);
    }
    #[wasm_bindgen(js_name = getRankIndex)]
    pub fn get_rank_index(&self) -> i32 {
        self.0.rank_index()
    }
    #[wasm_bindgen(js_name = setRankIndex)]
    pub fn set_rank_index(&mut self, index: i32) {
        self.0.set_rank_index(index);
    }
    #[wasm_bindgen(js_name = getTasksCompleted)]
    pub fn get_tasks_completed(&self) -> i32 {
        self.0.tasks_completed()
    }
    #[wasm_bindgen(js_name = incrementTasksCompleted)]
    pub fn increment_tasks_completed(&mut self) {
        self.0.increment_tasks_completed();
    }
    #[wasm_bindgen(js_name = getPerfectScores)]
    pub fn get_perfect_scores(&self) -> i32 {
        self.0.perfect_scores()
    }
    #[wasm_bindgen(js_name = incrementPerfectScores)]
    pub fn increment_perfect_scores(&mut self) {
        self.0.increment_perfect_scores();
    }
    #[wasm_bindgen(js_name = getTotalEarned)]
    pub fn get_total_earned(&self) -> i32 {
        self.0.total_earned()
    }
    #[wasm_bindgen(js_name = addToTotalEarned)]
    pub fn add_to_total_earned(&mut self, amount: i32) {
        self.0.add_to_total_earned(amount);
    }
    pub fn reset(&mut self) {
        self.0.reset();
    }
    #[wasm_bindgen(js_name = toJSON)]
    pub fn to_json(&self) -> String {
        self.0.to_json()
    }
    #[wasm_bindgen(js_name = fromJSON)]
    pub fn load_json(&mut self, json: &str) {
        self.0.load_json(json);
    }
}

#[wasm_bindgen(js_name = DataGenerator)]
pub struct WasmDataGenerator(crate::data_generator::DataGenerator);

#[wasm_bindgen(js_class = DataGenerator)]
impl WasmDataGenerator {
    /// Seeded like `std::mt19937::seed(seed)`; random when omitted.
    #[wasm_bindgen(constructor)]
    pub fn new(seed: Option<u32>) -> Self {
        Self(seed.map_or_else(
            crate::data_generator::DataGenerator::new,
            crate::data_generator::DataGenerator::with_seed,
        ))
    }
    #[wasm_bindgen(js_name = generateQuarterlySales)]
    pub fn generate_quarterly_sales(&mut self) -> String {
        self.0.quarterly_sales_json()
    }
    #[wasm_bindgen(js_name = generateMonthlyRevenue)]
    pub fn generate_monthly_revenue(&mut self) -> String {
        self.0.monthly_revenue_json()
    }
    #[wasm_bindgen(js_name = generateProductComparison)]
    pub fn generate_product_comparison(&mut self) -> String {
        self.0.product_comparison_json()
    }
    #[wasm_bindgen(js_name = generateCategoryBreakdown)]
    pub fn generate_category_breakdown(&mut self) -> String {
        self.0.category_breakdown_json()
    }
    #[wasm_bindgen(js_name = generateTrendAnalysis)]
    pub fn generate_trend_analysis(&mut self) -> String {
        self.0.trend_analysis_json()
    }
    #[wasm_bindgen(js_name = generateRandomData)]
    pub fn generate_random_data(&mut self, num_points: i32, min_val: i32, max_val: i32) -> String {
        self.0.random_data_json(num_points, min_val, max_val)
    }
}

#[wasm_bindgen(js_name = Scorer)]
pub struct WasmScorer(crate::scorer::Scorer);

#[wasm_bindgen(js_class = Scorer)]
impl WasmScorer {
    /// Seeded for deterministic replays; random when omitted.
    #[wasm_bindgen(constructor)]
    pub fn new(seed: Option<u32>) -> Self {
        Self(seed.map_or_else(crate::scorer::Scorer::new, crate::scorer::Scorer::with_seed))
    }
    #[wasm_bindgen(js_name = calculateChartScore)]
    pub fn calculate_chart_score(
        &mut self,
        data_type: &str,
        chart_type: &str,
        has_legend: bool,
        has_title: bool,
        has_grid: bool,
    ) -> i32 {
        self.0
            .calculate_chart_score(data_type, chart_type, has_legend, has_title, has_grid)
    }
    #[wasm_bindgen(js_name = getStarsFromScore)]
    pub fn get_stars_from_score(&self, score: i32) -> i32 {
        crate::scorer::stars_from_score(score)
    }
    #[wasm_bindgen(js_name = scoreChartAppropriateness)]
    pub fn score_chart_appropriateness(&mut self, data_type: &str, chart_type: &str) -> i32 {
        self.0.score_chart_appropriateness(data_type, chart_type)
    }
    #[wasm_bindgen(js_name = scoreVisualClarity)]
    pub fn score_visual_clarity(&mut self, has_legend: bool, has_title: bool, has_grid: bool) -> i32 {
        self.0.score_visual_clarity(has_legend, has_title, has_grid)
    }
    #[wasm_bindgen(js_name = scoreDataAccuracy)]
    pub fn score_data_accuracy(&mut self) -> i32 {
        self.0.score_data_accuracy()
    }
    #[wasm_bindgen(js_name = combineScores)]
    pub fn combine_scores(appropriateness: i32, clarity: i32, accuracy: i32) -> i32 {
        crate::scorer::combine_scores(appropriateness, clarity, accuracy)
    }
}

#[wasm_bindgen(js_name = Economy)]
#[derive(Default)]
pub struct WasmEconomy;

#[wasm_bindgen(js_class = Economy)]
impl WasmEconomy {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self
    }
    #[wasm_bindgen(js_name = calculateReward)]
    pub fn calculate_reward(&self, base_reward: i32, stars: i32, salary_multiplier: f64) -> i32 {
        crate::economy::calculate_reward(base_reward, stars, salary_multiplier)
    }
    #[wasm_bindgen(js_name = calculateReputation)]
    pub fn calculate_reputation(&self, stars: i32) -> i32 {
        crate::economy::calculate_reputation(stars)
    }
    #[wasm_bindgen(js_name = getSalaryMultiplier)]
    pub fn get_salary_multiplier(&self, rank_index: i32) -> f64 {
        crate::economy::salary_multiplier(rank_index)
    }
    #[wasm_bindgen(js_name = canPromote)]
    pub fn can_promote(&self, reputation: i32, current_rank: i32) -> bool {
        crate::economy::can_promote(reputation, current_rank)
    }
    #[wasm_bindgen(js_name = getRequiredReputation)]
    pub fn get_required_reputation(&self, rank_index: i32) -> i32 {
        crate::economy::required_reputation(rank_index)
    }
}

#[wasm_bindgen(js_name = TaskSystem)]
#[derive(Default)]
pub struct WasmTaskSystem;

#[wasm_bindgen(js_class = TaskSystem)]
impl WasmTaskSystem {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self
    }
    #[wasm_bindgen(js_name = getDifficultyForRank)]
    pub fn get_difficulty_for_rank(&self, rank_index: i32) -> i32 {
        crate::economy::difficulty_for_rank(rank_index)
    }
    #[wasm_bindgen(js_name = getBaseReward)]
    pub fn get_base_reward(&self, difficulty: i32) -> i32 {
        crate::economy::base_reward(difficulty)
    }
    #[wasm_bindgen(js_name = calculatePotentialReward)]
    pub fn calculate_potential_reward(&self, rank_index: i32, difficulty: i32) -> i32 {
        crate::economy::potential_reward(rank_index, difficulty)
    }
    #[wasm_bindgen(js_name = getTimeLimitForDifficulty)]
    pub fn get_time_limit_for_difficulty(&self, difficulty: i32) -> i32 {
        crate::economy::time_limit_for_difficulty(difficulty)
    }
}

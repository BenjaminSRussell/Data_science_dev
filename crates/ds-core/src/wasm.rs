//! `wasm-bindgen` exports. Thin: argument conversion only, logic lives in
//! the pure modules.

use crate::{
    achievements, ai, bank, character, contract, crime, data_format, economy_system, education, housing, jobs,
    legal_system, library, portfolio, project, stock, time, work_rewards,
};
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

// ---- economy system (src/js/game/EconomySystem.js) ----

fn js_rand(f: &js_sys::Function) -> impl FnMut() -> f64 + '_ {
    move || {
        f.call0(&JsValue::NULL)
            .ok()
            .and_then(|v| v.as_f64())
            .unwrap_or(f64::NAN)
    }
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct JsWeights {
    chart_appropriateness: f64,
    visual_clarity: f64,
    data_accuracy: f64,
}

impl From<economy_system::Weights> for JsWeights {
    fn from(w: economy_system::Weights) -> Self {
        Self {
            chart_appropriateness: w.chart_appropriateness,
            visual_clarity: w.visual_clarity,
            data_accuracy: w.data_accuracy,
        }
    }
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct JsTaste {
    appropriateness_delta: f64,
    clarity_delta: f64,
    weights: JsWeights,
    preference: Option<&'static str>,
}

fn to_js<T: serde::Serialize>(v: &T) -> Result<JsValue, JsValue> {
    v.serialize(&serde_wasm_bindgen::Serializer::new().serialize_missing_as_null(true))
        .map_err(Into::into)
}

#[wasm_bindgen(js_name = econRewardRange)]
pub fn econ_reward_range(potential_reward: f64) -> Vec<f64> {
    let (base, top) = economy_system::reward_range(potential_reward);
    vec![base, top]
}

#[wasm_bindgen(js_name = econEffectiveTimeLimit)]
pub fn econ_effective_time_limit(base: f64, time_perk: bool, rank_time_perk: bool, speed_bonus: f64) -> f64 {
    economy_system::effective_time_limit(base, time_perk, rank_time_perk, speed_bonus)
}

#[wasm_bindgen(js_name = econBossTaste)]
pub fn econ_boss_taste(
    liked: bool,
    disliked: bool,
    styled: bool,
    values_creativity: bool,
    values_clarity: bool,
) -> Result<JsValue, JsValue> {
    let t = economy_system::boss_taste(liked, disliked, styled, values_creativity, values_clarity);
    to_js(&JsTaste {
        appropriateness_delta: t.appropriateness_delta,
        clarity_delta: t.clarity_delta,
        weights: t.weights.into(),
        preference: t.preference,
    })
}

#[wasm_bindgen(js_name = econChartAppropriateness)]
pub fn econ_chart_appropriateness(
    is_optimal: bool,
    is_acceptable: bool,
    data_type: &str,
    selected: &str,
    rand: &js_sys::Function,
) -> f64 {
    economy_system::chart_appropriateness(is_optimal, is_acceptable, data_type, selected, &mut js_rand(rand))
}

#[wasm_bindgen(js_name = econAppropriatenessMatrix)]
pub fn econ_appropriateness_matrix(data_type: &str, chart: &str) -> Option<f64> {
    economy_system::appropriateness_matrix(data_type, chart)
}

#[wasm_bindgen(js_name = econVisualClarity)]
pub fn econ_visual_clarity(
    show_legend: bool,
    show_grid: bool,
    show_data_labels: bool,
    has_title: bool,
    rand: &js_sys::Function,
) -> f64 {
    economy_system::visual_clarity(show_legend, show_grid, show_data_labels, has_title, &mut js_rand(rand))
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct JsBreakdown {
    chart_type: f64,
    reading_aid: f64,
    title: f64,
    legend: f64,
}

#[derive(serde::Serialize)]
struct JsTopTier {
    score: f64,
    breakdown: JsBreakdown,
}

#[wasm_bindgen(js_name = econTopTierAccuracy)]
#[allow(clippy::too_many_arguments)]
pub fn econ_top_tier_accuracy(
    chart_type: &str,
    is_optimal: bool,
    is_acceptable: bool,
    show_data_labels: bool,
    show_grid: bool,
    show_legend: bool,
    title: &str,
    task_name: &str,
    subdomain: &str,
) -> Result<JsValue, JsValue> {
    let t = economy_system::top_tier_accuracy(
        chart_type,
        is_optimal,
        is_acceptable,
        show_data_labels,
        show_grid,
        show_legend,
        title,
        task_name,
        subdomain,
    );
    to_js(&JsTopTier {
        score: t.score,
        breakdown: JsBreakdown {
            chart_type: t.chart_type,
            reading_aid: t.reading_aid,
            title: t.title,
            legend: t.legend,
        },
    })
}

#[wasm_bindgen(js_name = econTitleNamesSubject)]
pub fn econ_title_names_subject(title: &str, task_name: &str, subdomain: &str) -> bool {
    economy_system::title_names_subject(title, task_name, subdomain)
}

#[wasm_bindgen(js_name = econWiringAccuracy)]
#[allow(clippy::too_many_arguments)]
pub fn econ_wiring_accuracy(
    has_type: bool,
    has_x: bool,
    has_y: bool,
    has_datasets: bool,
    has_data: bool,
    type_matches: bool,
    x_matches: bool,
    y_matches: bool,
    rand: &js_sys::Function,
) -> f64 {
    let w = economy_system::Wiring {
        has_type,
        has_x,
        has_y,
        has_datasets,
        has_data,
        type_matches,
        x_matches,
        y_matches,
    };
    economy_system::wiring_accuracy(w, &mut js_rand(rand))
}

#[wasm_bindgen(js_name = econScoreToStars)]
pub fn econ_score_to_stars(raw: f64) -> f64 {
    economy_system::score_to_stars(raw)
}

#[wasm_bindgen(js_name = econMoneyReward)]
#[allow(clippy::too_many_arguments)]
pub fn econ_money_reward(
    base: f64,
    stars: f64,
    time_limit: f64,
    elapsed: Option<f64>,
    max_bonus_rank: bool,
    bonus_perk: bool,
    premium_rank: bool,
    client_pay: f64,
) -> f64 {
    economy_system::money_reward(economy_system::Pay {
        base,
        stars,
        time_limit,
        elapsed,
        max_bonus_rank,
        bonus_perk,
        premium_rank,
        client_pay,
    })
}

#[wasm_bindgen(js_name = econRepReward)]
pub fn econ_rep_reward(stars: f64, rep_boost: bool) -> f64 {
    economy_system::rep_reward(stars, rep_boost)
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct JsGrade {
    chart_appropriateness: f64,
    visual_clarity: f64,
    data_accuracy: f64,
    raw_score: f64,
    stars: f64,
    preference: Option<&'static str>,
}

/// Grade three scored components. `taste` flags: liked, disliked, styled,
/// valuesCreativity, valuesClarity.
#[wasm_bindgen(js_name = econGrade)]
#[allow(clippy::too_many_arguments)]
pub fn econ_grade(
    appropriateness: f64,
    clarity: f64,
    accuracy: f64,
    software: &[f64],
    taste: &[u8],
    strictness: f64,
    boss_favor_perk: bool,
    boss_tolerance_rank: bool,
) -> Result<JsValue, JsValue> {
    let flag = |i: usize| taste.get(i).is_some_and(|v| *v != 0);
    let t = economy_system::boss_taste(flag(0), flag(1), flag(2), flag(3), flag(4));
    let sw = |i: usize| software.get(i).copied().unwrap_or(f64::NAN);
    let g = economy_system::grade(
        appropriateness,
        clarity,
        accuracy,
        economy_system::Weights {
            chart_appropriateness: sw(0),
            visual_clarity: sw(1),
            data_accuracy: sw(2),
        },
        &t,
        strictness,
        boss_favor_perk,
        boss_tolerance_rank,
    );
    to_js(&JsGrade {
        chart_appropriateness: g.chart_appropriateness,
        visual_clarity: g.visual_clarity,
        data_accuracy: g.data_accuracy,
        raw_score: g.raw_score,
        stars: g.stars,
        preference: t.preference,
    })
}

#[wasm_bindgen(js_name = econTax)]
pub fn econ_tax(income: f64) -> f64 {
    economy_system::calculate_tax(income)
}

#[wasm_bindgen(js_name = econTransportationCost)]
pub fn econ_transportation_cost(
    monthly_upkeep: f64,
    is_monthly: bool,
    travel_speed: f64,
    rand: &js_sys::Function,
) -> f64 {
    let v = economy_system::Vehicle {
        monthly_upkeep,
        is_monthly,
        travel_speed,
    };
    economy_system::transportation_cost(v, &mut js_rand(rand))
}

#[wasm_bindgen(js_name = econDailyLiving)]
pub fn econ_daily_living(at_home: bool, rand: &js_sys::Function) -> f64 {
    economy_system::daily_living(at_home, &mut js_rand(rand))
}

#[wasm_bindgen(js_name = econDailyTotal)]
pub fn econ_daily_total(living: f64, transport: f64) -> f64 {
    economy_system::daily_total(living, transport)
}

#[wasm_bindgen(js_name = econDiscountedPrice)]
pub fn econ_discounted_price(price: f64) -> f64 {
    economy_system::discounted_price(price)
}

#[wasm_bindgen(js_name = econSalaryMultiplierFor)]
pub fn econ_salary_multiplier_for(m: f64) -> f64 {
    economy_system::salary_multiplier_for(m)
}

// ---- PR5: LegalSystem rules ----

#[derive(serde::Serialize)]
struct JsLicense {
    id: &'static str,
    name: &'static str,
    cost: f64,
}

#[derive(serde::Serialize)]
struct JsLawyerTier {
    id: &'static str,
    name: &'static str,
    cost: f64,
    reduction: f64,
}

/// The license catalog (fresh array of plain objects each call).
#[wasm_bindgen(js_name = legalLicenses)]
pub fn legal_licenses() -> Result<JsValue, JsValue> {
    let v: Vec<JsLicense> = legal_system::LICENSES
        .iter()
        .map(|l| JsLicense {
            id: l.id,
            name: l.name,
            cost: l.cost,
        })
        .collect();
    to_js(&v)
}

/// Lawyer retainers, cheapest first.
#[wasm_bindgen(js_name = legalLawyerTiers)]
pub fn legal_lawyer_tiers() -> Result<JsValue, JsValue> {
    let v: Vec<JsLawyerTier> = legal_system::LAWYER_TIERS
        .iter()
        .map(|l| JsLawyerTier {
            id: l.id,
            name: l.name,
            cost: l.cost,
            reduction: l.reduction,
        })
        .collect();
    to_js(&v)
}

#[wasm_bindgen(js_name = legalLawyerReduction)]
pub fn legal_lawyer_reduction(tier: Option<String>) -> f64 {
    legal_system::lawyer_reduction(tier.as_deref())
}

#[derive(serde::Serialize)]
struct JsResult {
    error: Option<&'static str>,
    value: f64,
}

/// `{ error, value }`: error is unknown / owned / funds; value is the new money.
#[wasm_bindgen(js_name = legalAcquireLicense)]
pub fn legal_acquire_license(cost: Option<f64>, owned: bool, money: f64) -> Result<JsValue, JsValue> {
    use legal_system::AcquireError as E;
    to_js(&match legal_system::acquire_license(cost, owned, money) {
        Ok(m) => JsResult { error: None, value: m },
        Err(e) => JsResult {
            error: Some(match e {
                E::Unknown => "unknown",
                E::AlreadyOwned => "owned",
                E::InsufficientFunds => "funds",
            }),
            value: money,
        },
    })
}

/// `{ error, value }`: error is unknown / retained / funds; value is the retainer cost.
#[wasm_bindgen(js_name = legalHireLawyer)]
pub fn legal_hire_lawyer(tier: Option<String>, current: Option<String>, money: f64) -> Result<JsValue, JsValue> {
    use legal_system::HireError as E;
    to_js(
        &match legal_system::hire_lawyer(tier.as_deref(), current.as_deref(), money) {
            Ok(cost) => JsResult {
                error: None,
                value: cost,
            },
            Err(e) => JsResult {
                error: Some(match e {
                    E::UnknownTier => "unknown",
                    E::AlreadyRetained => "retained",
                    E::CannotAfford => "funds",
                }),
                value: 0.0,
            },
        },
    )
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct JsWeek {
    audited: bool,
    fine: f64,
    legal_trouble: f64,
    stored_trouble: Option<f64>,
    money: Option<f64>,
}

#[wasm_bindgen(js_name = legalProcessWeek)]
pub fn legal_process_week(
    trouble: f64,
    money: f64,
    lawyer: Option<String>,
    rng: &js_sys::Function,
) -> Result<JsValue, JsValue> {
    let w = legal_system::process_week(trouble, money, lawyer.as_deref(), &mut js_rand(rng));
    to_js(&JsWeek {
        audited: w.audited,
        fine: w.fine,
        legal_trouble: w.legal_trouble,
        stored_trouble: w.stored_trouble,
        money: w.money,
    })
}

/// `[severity, legalTrouble, heat]`
#[wasm_bindgen(js_name = legalIssue)]
pub fn legal_issue(severity: f64, trouble: f64) -> Vec<f64> {
    let i = legal_system::legal_issue(severity, trouble);
    vec![i.severity, i.legal_trouble, i.heat]
}

// ---- PR6: Housing rules ----

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct JsHousingTier {
    id: &'static str,
    name: &'static str,
    price: f64,
    weekly_rent: f64,
}

/// The home ladder, cheapest first.
#[wasm_bindgen(js_name = housingLadder)]
pub fn housing_ladder() -> Result<JsValue, JsValue> {
    let v: Vec<JsHousingTier> = housing::LADDER
        .iter()
        .map(|t| JsHousingTier {
            id: t.id,
            name: t.name,
            price: t.price,
            weekly_rent: t.weekly_rent,
        })
        .collect();
    to_js(&v)
}

/// Ladder index of a known level, or -1.
#[wasm_bindgen(js_name = housingLevelIndex)]
pub fn housing_level_index(level: Option<String>) -> i32 {
    housing::level_index(level.as_deref()).map_or(-1, |i| i as i32)
}

/// Ladder index of the level's tier (unknown levels are the apartment).
#[wasm_bindgen(js_name = housingTierIndex)]
pub fn housing_tier_index(level: Option<String>) -> u32 {
    housing::tier_index(level.as_deref()) as u32
}

/// Ladder index of the next home, or -1 at the top.
#[wasm_bindgen(js_name = housingNextIndex)]
pub fn housing_next_index(level: Option<String>) -> i32 {
    housing::next_index(level.as_deref()).map_or(-1, |i| i as i32)
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct JsHousingBuy {
    error: Option<&'static str>,
    index: i32,
    money: f64,
    total_spent: f64,
}

/// `{ error: null | 'maxed' | 'funds', index, money, totalSpent }`
#[wasm_bindgen(js_name = housingBuyNext)]
pub fn housing_buy_next(level: Option<String>, money: f64, total_spent: f64) -> Result<JsValue, JsValue> {
    let r = match housing::buy_next(level.as_deref(), money, total_spent) {
        Ok(b) => JsHousingBuy {
            error: None,
            index: b.index as i32,
            money: b.money,
            total_spent: b.total_spent,
        },
        Err(housing::BuyError::Maxed) => JsHousingBuy {
            error: Some("maxed"),
            index: -1,
            money,
            total_spent,
        },
        Err(housing::BuyError::Funds(i)) => JsHousingBuy {
            error: Some("funds"),
            index: i as i32,
            money,
            total_spent,
        },
    };
    to_js(&r)
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct JsHousingRent {
    error: Option<&'static str>,
    index: u32,
    week: f64,
    amount: f64,
    money: f64,
    total_earned: f64,
    weekly_income: f64,
}

/// `{ error: null | 'no_rent' | 'collected', index, week, amount, money, totalEarned, weeklyIncome }`
#[wasm_bindgen(js_name = housingCollectRent)]
pub fn housing_collect_rent(
    level: Option<String>,
    day: f64,
    last_week: Option<f64>,
    money: f64,
    total_earned: f64,
    weekly_income: f64,
) -> Result<JsValue, JsValue> {
    let wallet = housing::Wallet {
        money,
        total_earned,
        weekly_income,
    };
    let fail = |e| JsHousingRent {
        error: Some(e),
        index: 0,
        week: 0.0,
        amount: 0.0,
        money,
        total_earned,
        weekly_income,
    };
    to_js(&match housing::collect_rent(level.as_deref(), day, last_week, wallet) {
        Ok(r) => JsHousingRent {
            error: None,
            index: r.index as u32,
            week: r.week,
            amount: r.amount,
            money: r.money,
            total_earned: r.total_earned,
            weekly_income: r.weekly_income,
        },
        Err(housing::RentError::NoRent) => fail("no_rent"),
        Err(housing::RentError::AlreadyCollected) => fail("collected"),
    })
}

// ---- PR7: CrimeSystem rules ----

/// `[heat, crimes, under, days]` from JS (numbers already `Number(...)`).
fn crime_state(heat: f64, crimes: f64, under: bool, days: f64) -> crime::State {
    crime::State {
        heat,
        crimes,
        under,
        days,
    }
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct JsCrimePatch {
    heat: Option<f64>,
    crimes_committed: Option<f64>,
    is_under_investigation: Option<bool>,
    investigation_days: Option<f64>,
    /// Heat gained (`after`), or the day's event (`processDay`).
    heat_gained: Option<f64>,
    event: Option<&'static str>,
}

fn crime_patch(w: crime::Work, heat_gained: Option<f64>, event: Option<&'static str>) -> Result<JsValue, JsValue> {
    to_js(&JsCrimePatch {
        heat: w.p.heat,
        crimes_committed: w.p.crimes,
        is_under_investigation: w.p.under,
        investigation_days: w.p.days,
        heat_gained,
        event,
    })
}

fn crime_kind(kind: &str) -> Result<crime::Kind, JsValue> {
    crime::Kind::parse(kind).ok_or_else(|| JsValue::from_str("unknown crime"))
}

/// `[baseRisk, floor, heatGain, ethicsLoss]`, or undefined for an unknown crime.
#[wasm_bindgen(js_name = crimeSpec)]
pub fn crime_spec(kind: Option<String>) -> Option<Vec<f64>> {
    let s = crime::Kind::parse(kind.as_deref()?)?.spec();
    Some(vec![s.base_risk, s.floor, s.heat_gain, s.ethics_loss])
}

/// `[FABRICATE_MONEY, FABRICATE_REPUTATION, RATHOLE_SAVING]`
#[wasm_bindgen(js_name = crimeConstants)]
pub fn crime_constants() -> Vec<f64> {
    vec![
        crime::FABRICATE_MONEY,
        crime::FABRICATE_REPUTATION,
        crime::RATHOLE_SAVING,
    ]
}

#[wasm_bindgen(js_name = crimeSituationalRisk)]
pub fn crime_situational_risk(crimes: f64, under: bool) -> f64 {
    crime::situational_risk(crimes, under)
}

#[wasm_bindgen(js_name = crimeRisk)]
pub fn crime_risk(kind: &str, heat: f64, crimes: f64, under: bool) -> Result<f64, JsValue> {
    Ok(crime::risk(crime_kind(kind)?, &crime_state(heat, crimes, under, 0.0)))
}

/// Draws one roll; true when the crime fails.
#[wasm_bindgen(js_name = crimeRollFails)]
pub fn crime_roll_fails(kind: &str, risk: f64, luck: f64, focus: f64, rng: &js_sys::Function) -> Result<bool, JsValue> {
    Ok(crime::roll_fails(
        crime_kind(kind)?,
        risk,
        luck,
        focus,
        &mut js_rand(rng),
    ))
}

#[wasm_bindgen(js_name = crimeTriggerInvestigation)]
pub fn crime_trigger_investigation(heat: f64, crimes: f64, under: bool, days: f64) -> Result<JsValue, JsValue> {
    let mut w = crime::Work::new(crime_state(heat, crimes, under, days));
    crime::trigger_investigation(&mut w);
    crime_patch(w, None, None)
}

#[wasm_bindgen(js_name = crimeRecordArrest)]
pub fn crime_record_arrest(heat: f64, crimes: f64, under: bool, days: f64) -> Result<JsValue, JsValue> {
    let mut w = crime::Work::new(crime_state(heat, crimes, under, days));
    crime::record_arrest(&mut w);
    crime_patch(w, None, None)
}

#[wasm_bindgen(js_name = crimeAddHeat)]
pub fn crime_add_heat(
    heat: f64,
    crimes: f64,
    under: bool,
    days: f64,
    amount: f64,
    rng: &js_sys::Function,
) -> Result<JsValue, JsValue> {
    let mut w = crime::Work::new(crime_state(heat, crimes, under, days));
    crime::add_heat(&mut w, amount, &mut js_rand(rng));
    crime_patch(w, None, None)
}

#[wasm_bindgen(js_name = crimeDecayHeat)]
pub fn crime_decay_heat(heat: f64) -> f64 {
    let mut w = crime::Work::new(crime_state(heat, 0.0, false, 0.0));
    crime::decay_heat(&mut w);
    w.s.heat
}

/// Patch plus `event`: 'arrested', 'cleared' or null.
#[wasm_bindgen(js_name = crimeProcessDay)]
pub fn crime_process_day(heat: f64, crimes: f64, under: bool, days: f64) -> Result<JsValue, JsValue> {
    let mut w = crime::Work::new(crime_state(heat, crimes, under, days));
    let event = match crime::process_day(&mut w) {
        crime::Day::Quiet => None,
        crime::Day::Arrested => Some("arrested"),
        crime::Day::Cleared => Some("cleared"),
    };
    crime_patch(w, None, event)
}

/// After an attempt: outcome is 'success', 'failed', 'caught' or 'invalid'.
#[wasm_bindgen(js_name = crimeAfter)]
#[allow(clippy::too_many_arguments)]
pub fn crime_after(
    kind: &str,
    outcome: &str,
    heat: f64,
    crimes: f64,
    under: bool,
    days: f64,
    rng: &js_sys::Function,
) -> Result<JsValue, JsValue> {
    let outcome = match outcome {
        "success" => crime::Outcome::Success,
        "failed" => crime::Outcome::Failed { caught: false },
        "caught" => crime::Outcome::Failed { caught: true },
        _ => crime::Outcome::Invalid,
    };
    let mut w = crime::Work::new(crime_state(heat, crimes, under, days));
    let gained = crime::after_crime(&mut w, crime_kind(kind)?, outcome, &mut js_rand(rng));
    crime_patch(w, gained, None)
}

/// `{ error: null | 'amount' | 'funds', value }`: value is the money after hiding.
#[wasm_bindgen(js_name = crimeRatholeHide)]
pub fn crime_rathole_hide(amount: f64, money: f64) -> Result<JsValue, JsValue> {
    to_js(&match crime::rathole_hide(amount, money) {
        Ok(m) => JsResult { error: None, value: m },
        Err(crime::RatholeError::InvalidAmount) => JsResult {
            error: Some("amount"),
            value: money,
        },
        Err(crime::RatholeError::InsufficientFunds) => JsResult {
            error: Some("funds"),
            value: money,
        },
    })
}

#[wasm_bindgen(js_name = crimeHeatEvents)]
pub fn crime_heat_events(
    heat: f64,
    crimes: f64,
    under: bool,
    days: f64,
    rng: &js_sys::Function,
) -> Result<JsValue, JsValue> {
    let mut w = crime::Work::new(crime_state(heat, crimes, under, days));
    crime::heat_events(&mut w, &mut js_rand(rng));
    crime_patch(w, None, None)
}

// ---- PR8: EducationSystem rules ----

#[derive(serde::Serialize)]
struct JsQuestion {
    q: &'static str,
    options: [&'static str; 4],
    correct: u32,
}

#[derive(serde::Serialize)]
struct JsCourse {
    id: &'static str,
    name: &'static str,
    cost: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    prereqs: Option<&'static [&'static str]>,
    description: &'static str,
    questions: Vec<JsQuestion>,
}

/// The course catalog in catalog order (fresh objects each call).
#[wasm_bindgen(js_name = eduCourses)]
pub fn edu_courses() -> Result<JsValue, JsValue> {
    let v: Vec<JsCourse> = education::COURSES
        .iter()
        .map(|c| JsCourse {
            id: c.id,
            name: c.name,
            cost: c.cost,
            prereqs: c.prereqs,
            description: c.description,
            questions: c
                .questions
                .iter()
                .map(|q| JsQuestion {
                    q: q.q,
                    options: q.options,
                    correct: q.correct,
                })
                .collect(),
        })
        .collect();
    to_js(&v)
}

#[derive(serde::Serialize)]
struct JsDegree {
    key: &'static str,
    name: &'static str,
    reqs: &'static [&'static str],
    reputation: f64,
    stats: &'static [(&'static str, f64)],
}

/// Degrees in order; `stats` is `[[stat, xp], ...]` in award order.
#[wasm_bindgen(js_name = eduDegrees)]
pub fn edu_degrees() -> Result<JsValue, JsValue> {
    let v: Vec<JsDegree> = education::DEGREES
        .iter()
        .map(|d| JsDegree {
            key: d.key,
            name: d.name,
            reqs: d.reqs,
            reputation: d.reputation,
            stats: d.stats,
        })
        .collect();
    to_js(&v)
}

#[wasm_bindgen(js_name = eduPassRatio)]
pub fn edu_pass_ratio() -> f64 {
    education::PASS_RATIO
}

#[wasm_bindgen(js_name = eduRequiredCorrect)]
pub fn edu_required_correct(total: f64) -> f64 {
    education::required_correct(total)
}

#[derive(serde::Serialize)]
struct JsEnroll {
    error: Option<&'static str>,
    missing: Vec<&'static str>,
    cost: f64,
}

/// `{ error: null | 'completed' | 'unknown' | 'prereqs' | 'funds', missing, cost }`
#[wasm_bindgen(js_name = eduCanEnroll)]
pub fn edu_can_enroll(id: Option<String>, completed: Vec<String>, money: f64) -> Result<JsValue, JsValue> {
    use education::EnrollError as E;
    let fail = |e| JsEnroll {
        error: Some(e),
        missing: Vec::new(),
        cost: 0.0,
    };
    to_js(&match education::can_enroll(id.as_deref(), &completed, money) {
        Ok(cost) => JsEnroll {
            error: None,
            missing: Vec::new(),
            cost,
        },
        Err(E::Completed) => fail("completed"),
        Err(E::Unknown) => fail("unknown"),
        Err(E::Prereqs(missing)) => JsEnroll {
            error: Some("prereqs"),
            missing,
            cost: 0.0,
        },
        Err(E::Funds) => fail("funds"),
    })
}

#[derive(serde::Serialize)]
struct JsReward {
    stats: &'static [(&'static str, f64)],
    money: f64,
    reputation: f64,
}

/// `{ stats: [[stat, xp], ...], money, reputation }`
#[wasm_bindgen(js_name = eduCourseReward)]
pub fn edu_course_reward(id: Option<String>) -> Result<JsValue, JsValue> {
    let r = education::course_reward(id.as_deref());
    to_js(&JsReward {
        stats: r.stats,
        money: r.money,
        reputation: r.reputation,
    })
}

/// Indexes into eduDegrees() of the degrees just earned.
#[wasm_bindgen(js_name = eduNewlyEarned)]
pub fn edu_newly_earned(acquired: Vec<u8>, completed: Vec<String>) -> Vec<u32> {
    let acquired: Vec<bool> = acquired.iter().map(|&a| a != 0).collect();
    education::newly_earned(&acquired, &completed)
        .into_iter()
        .map(|i| i as u32)
        .collect()
}

#[wasm_bindgen(js_name = eduNormalizeCompleted)]
pub fn edu_normalize_completed(ids: Vec<String>) -> Vec<String> {
    education::normalize_completed(&ids)
}

#[wasm_bindgen(js_name = portfolioSchemaVersion)]
pub fn portfolio_schema_version() -> u32 {
    portfolio::SCHEMA_VERSION
}

#[wasm_bindgen(js_name = portfolioMaxEntries)]
pub fn portfolio_max_entries() -> u32 {
    portfolio::MAX_ENTRIES as u32
}

/// 'newer' | 'drop' | 'upgrade'
#[wasm_bindgen(js_name = portfolioMigrationAction)]
pub fn portfolio_migration_action(schema_version: f64, has_id_or_name: bool) -> String {
    match portfolio::migration_action(schema_version, has_id_or_name) {
        portfolio::Migration::Newer => "newer",
        portfolio::Migration::Drop => "drop",
        portfolio::Migration::Upgrade => "upgrade",
    }
    .to_string()
}

#[wasm_bindgen(js_name = portfolioMakeEntry)]
pub fn portfolio_make_entry(input: JsValue) -> Result<JsValue, JsValue> {
    let input: portfolio::EntryInput = serde_wasm_bindgen::from_value(input)?;
    to_js(&portfolio::make_entry(&input))
}

#[wasm_bindgen(js_name = portfolioKeepFrom)]
pub fn portfolio_keep_from(len: u32) -> u32 {
    portfolio::keep_from(len as usize) as u32
}

/// Indexes of the kept entries, in list order.
#[wasm_bindgen(js_name = portfolioFilterIndexes)]
pub fn portfolio_filter_indexes(input: JsValue) -> Result<Vec<u32>, JsValue> {
    let input: portfolio::FilterInput = serde_wasm_bindgen::from_value(input)?;
    Ok(portfolio::filter_indexes(&input)
        .into_iter()
        .map(|i| i as u32)
        .collect())
}

#[wasm_bindgen(js_name = portfolioDomains)]
pub fn portfolio_domains(input: JsValue) -> Result<JsValue, JsValue> {
    let input: portfolio::ListInput = serde_wasm_bindgen::from_value(input)?;
    to_js(&portfolio::domains(&input))
}

#[wasm_bindgen(js_name = portfolioStats)]
pub fn portfolio_stats(input: JsValue) -> Result<JsValue, JsValue> {
    let input: portfolio::ListInput = serde_wasm_bindgen::from_value(input)?;
    to_js(&portfolio::stats(&input))
}

#[wasm_bindgen(js_name = jobSkillFactor)]
pub fn job_skill_factor(stat_values: Vec<f64>) -> f64 {
    jobs::skill_factor(&stat_values)
}

/// Indexes of the categories whose minimum reputation is met.
#[wasm_bindgen(js_name = jobQualifying)]
pub fn job_qualifying(reputation: f64, min_reps: Vec<f64>) -> Vec<u32> {
    jobs::qualifying(reputation, &min_reps)
        .into_iter()
        .map(|i| i as u32)
        .collect()
}

#[wasm_bindgen(js_name = jobLevelIndex)]
pub fn job_level_index(reputation: f64, min_reps: Vec<f64>) -> u32 {
    jobs::level_index(reputation, &min_reps) as u32
}

#[wasm_bindgen(js_name = jobInReach)]
pub fn job_in_reach(difficulty: f64, intelligence: f64, analytics: f64) -> bool {
    jobs::in_reach(difficulty, intelligence, analytics)
}

#[wasm_bindgen(js_name = jobClampQuality)]
pub fn job_clamp_quality(quality: f64) -> f64 {
    jobs::clamp_quality(quality)
}

#[wasm_bindgen(js_name = jobPay)]
pub fn job_pay(base_pay: f64, quality: f64, skill_factor: f64, client_pay_multiplier: f64) -> f64 {
    jobs::pay(base_pay, quality, skill_factor, client_pay_multiplier)
}

#[wasm_bindgen(js_name = jobXpGain)]
pub fn job_xp_gain(amount: f64, quality: f64) -> f64 {
    jobs::xp_gain(amount, quality)
}

/// `explicit` is the task's reputationReward when it has one, else undefined.
#[wasm_bindgen(js_name = jobReputationFor)]
pub fn job_reputation_for(difficulty: f64, explicit: Option<f64>) -> f64 {
    jobs::reputation_for(difficulty, explicit)
}

#[wasm_bindgen(js_name = jobReputationOwed)]
pub fn job_reputation_owed(reputation_full: f64, quality: f64) -> f64 {
    jobs::reputation_owed(reputation_full, quality)
}

/// Applied money/reputation plus the new values of the fields that change.
#[wasm_bindgen(js_name = workRewardGrant)]
pub fn work_reward_grant(
    money: f64,
    reputation: f64,
    money_in: f64,
    weekly_in: f64,
    total_in: f64,
    reputation_in: f64,
) -> Result<JsValue, JsValue> {
    to_js(&work_rewards::grant(
        money,
        reputation,
        money_in,
        weekly_in,
        total_in,
        reputation_in,
    ))
}

/// Ids of the achievements whose condition now holds and that aren't in `have`.
#[wasm_bindgen(js_name = achievementsNewlyEarned)]
pub fn achievements_newly_earned(stats: JsValue, have: Vec<String>) -> Result<Vec<String>, JsValue> {
    let s: achievements::Stats = serde_wasm_bindgen::from_value(stats)?;
    Ok(achievements::newly_earned(&s, &have))
}

/// One day advance of the calendar (see time.rs).
#[wasm_bindgen(js_name = timeAdvanceDay)]
pub fn time_advance_day(calendar: JsValue) -> Result<JsValue, JsValue> {
    let c: time::Calendar = serde_wasm_bindgen::from_value(calendar)?;
    to_js(&time::advance_day(&c))
}

#[wasm_bindgen(js_name = timeUseEnergy)]
pub fn time_use_energy(energy: f64, max_energy: f64, amount: f64) -> Result<JsValue, JsValue> {
    to_js(&time::use_energy(energy, max_energy, amount))
}

#[wasm_bindgen(js_name = timeRestoreEnergy)]
pub fn time_restore_energy(energy: f64, max_energy: f64, amount: f64) -> f64 {
    time::restore_energy(energy, max_energy, amount)
}

#[wasm_bindgen(js_name = timeDrainEnergy)]
pub fn time_drain_energy(energy: f64, amount: f64) -> Result<JsValue, JsValue> {
    to_js(&time::drain_energy(energy, amount))
}

#[wasm_bindgen(js_name = timeHasEnergy)]
pub fn time_has_energy(energy: f64, amount: f64) -> bool {
    time::has_energy(energy, amount)
}

/// "ok", "time" or "energy".
#[wasm_bindgen(js_name = timeActionStatus)]
pub fn time_action_status(remaining_slots: f64, time_slots: f64, energy: f64, energy_cost: f64) -> String {
    time::action_status(remaining_slots, time_slots, energy, energy_cost)
}

/// Save fields (all numbers, NaN when missing) to the clamped calendar.
#[wasm_bindgen(js_name = timeLoad)]
pub fn time_load(input: JsValue) -> Result<JsValue, JsValue> {
    let i: time::LoadInput = serde_wasm_bindgen::from_value(input)?;
    to_js(&time::load(&i))
}

#[wasm_bindgen(js_name = characterXpForNextLevel)]
pub fn character_xp_for_next_level(xp_per_level: f64, level: f64) -> f64 {
    character::xp_for_next_level(xp_per_level, level)
}

#[wasm_bindgen(js_name = characterAlignment)]
pub fn character_alignment(ethics: f64) -> String {
    character::alignment(ethics).to_string()
}

#[wasm_bindgen(js_name = characterModifyEthics)]
pub fn character_modify_ethics(ethics: f64, amount: f64) -> f64 {
    character::modify_ethics(ethics, amount)
}

#[wasm_bindgen(js_name = characterAddExperience)]
pub fn character_add_experience(
    xp: f64,
    level: f64,
    max_level: f64,
    xp_per_level: f64,
    amount: f64,
) -> Result<JsValue, JsValue> {
    to_js(&character::add_experience(xp, level, max_level, xp_per_level, amount))
}

#[wasm_bindgen(js_name = characterTotalBonuses)]
pub fn character_total_bonuses(
    intelligence: f64,
    analytics: f64,
    focus: f64,
    stamina: f64,
    charisma: f64,
    luck: f64,
) -> Result<JsValue, JsValue> {
    to_js(&character::total_bonuses(
        intelligence,
        analytics,
        focus,
        stamina,
        charisma,
        luck,
    ))
}

#[wasm_bindgen(js_name = characterStartingStat)]
pub fn character_starting_stat(value: f64, max: f64) -> f64 {
    character::starting_stat(value, max)
}

#[wasm_bindgen(js_name = characterEffectValue)]
pub fn character_effect_value(value: f64, level: f64, is_threshold: bool) -> f64 {
    character::effect_value(value, level, is_threshold)
}

#[wasm_bindgen(js_name = characterThresholdMet)]
pub fn character_threshold_met(threshold: f64, level: f64) -> bool {
    character::threshold_met(threshold, level)
}

#[wasm_bindgen(js_name = characterTrainingGain)]
pub fn character_training_gain(xp_gain: f64, luck: f64) -> f64 {
    character::training_gain(xp_gain, luck)
}

#[wasm_bindgen(js_name = projectIdleCheck)]
pub fn project_idle_check(day: f64, last_worked: f64, start_day: f64, last_reminder: f64) -> Result<JsValue, JsValue> {
    to_js(&project::idle_check(day, last_worked, start_day, last_reminder))
}

#[wasm_bindgen(js_name = projectStageWork)]
pub fn project_stage_work(
    work_power: f64,
    ai_bonus: f64,
    creativity: f64,
    intelligence_work: f64,
    hardware_multiplier: f64,
    library_multiplier: f64,
) -> f64 {
    project::stage_work(
        work_power,
        ai_bonus,
        creativity,
        intelligence_work,
        hardware_multiplier,
        library_multiplier,
    )
}

#[wasm_bindgen(js_name = projectBugChance)]
pub fn project_bug_chance(base: f64, error_cut: f64) -> f64 {
    project::bug_chance(base, error_cut)
}

#[wasm_bindgen(js_name = projectBuggedWork)]
pub fn project_bugged_work(effective: f64, bugged: bool) -> f64 {
    project::bugged_work(effective, bugged)
}

#[wasm_bindgen(js_name = projectStageCarry)]
pub fn project_stage_carry(progress: f64, max_progress: f64, next_max_progress: f64) -> f64 {
    project::stage_carry(progress, max_progress, next_max_progress)
}

#[wasm_bindgen(js_name = projectRequirementMet)]
pub fn project_requirement_met(has_requirement: bool, required: f64, actual: f64) -> bool {
    project::requirement_met(has_requirement, required, actual)
}

#[wasm_bindgen(js_name = contractWorkStep)]
pub fn contract_work_step(progress: f64, amount: f64, time_required: f64) -> Result<JsValue, JsValue> {
    to_js(&contract::work_step(progress, amount, time_required))
}

#[wasm_bindgen(js_name = contractWorkFinished)]
pub fn contract_work_finished(progress: f64, required: f64) -> bool {
    contract::work_finished(progress, required)
}

#[wasm_bindgen(js_name = contractCompletionPercent)]
pub fn contract_completion_percent(progress: f64, required: f64) -> f64 {
    contract::completion_percent(progress, required)
}

#[wasm_bindgen(js_name = contractDaysEarly)]
pub fn contract_days_early(deadline_day: f64, today: f64) -> f64 {
    contract::days_early(deadline_day, today)
}

#[wasm_bindgen(js_name = contractEarlyBonus)]
pub fn contract_early_bonus(base_pay: f64, days_early: f64, required: f64) -> f64 {
    contract::early_bonus(base_pay, days_early, required)
}

#[wasm_bindgen(js_name = contractReputationReward)]
pub fn contract_reputation_reward(difficulty: f64) -> f64 {
    contract::reputation_reward(difficulty)
}

#[wasm_bindgen(js_name = contractNotBelow)]
pub fn contract_not_below(actual: f64, required: f64) -> bool {
    contract::not_below(actual, required)
}

#[wasm_bindgen(js_name = contractMeets)]
pub fn contract_meets(actual: f64, required: f64) -> bool {
    contract::meets(actual, required)
}

#[wasm_bindgen(js_name = contractPerfectQuality)]
pub fn contract_perfect_quality(quality: f64, bar: f64) -> bool {
    contract::perfect_quality(quality, bar)
}

#[wasm_bindgen(js_name = contractAcceptDeadline)]
pub fn contract_accept_deadline(accepted_day: f64, time_required: f64) -> f64 {
    contract::acceptance_deadline(accepted_day, time_required)
}

#[wasm_bindgen(js_name = projectReputationChange)]
pub fn project_reputation_change(difficulty: f64, ethics: f64) -> f64 {
    project::reputation_change(difficulty, ethics)
}

#[wasm_bindgen(js_name = projectDataPoints)]
pub fn project_data_points(difficulty: f64, stage_count: f64) -> f64 {
    project::data_points(difficulty, stage_count)
}

#[wasm_bindgen(js_name = contractMultiplierInRange)]
pub fn contract_multiplier_in_range(n: f64) -> bool {
    contract::multiplier_in_range(n)
}

#[wasm_bindgen(js_name = contractBonusAmount)]
pub fn contract_bonus_amount(base_pay: f64, multiplier: f64) -> f64 {
    contract::bonus_amount(base_pay, multiplier)
}

#[wasm_bindgen(js_name = aiProcessingPower)]
pub fn ai_processing_power(speed: f64, hardware_bonus: f64) -> f64 {
    ai::processing_power(speed, hardware_bonus)
}

#[wasm_bindgen(js_name = aiStageModifiers)]
pub fn ai_stage_modifiers(input: JsValue) -> Result<JsValue, JsValue> {
    let i: ai::StageInput = serde_wasm_bindgen::from_value(input)?;
    to_js(&ai::stage_modifiers(&i))
}

#[wasm_bindgen(js_name = aiTrain)]
pub fn ai_train(input: JsValue) -> Result<JsValue, JsValue> {
    let i: ai::TrainInput = serde_wasm_bindgen::from_value(input)?;
    to_js(&ai::train(&i))
}

#[wasm_bindgen(js_name = stockStep)]
pub fn stock_step(input: JsValue) -> Result<JsValue, JsValue> {
    let i: stock::StepInput = serde_wasm_bindgen::from_value(input)?;
    to_js(&stock::step(&i))
}

#[wasm_bindgen(js_name = hardwareTotals)]
pub fn hardware_totals(input: JsValue) -> Result<JsValue, JsValue> {
    let i: crate::hardware::TotalsInput = serde_wasm_bindgen::from_value(input)?;
    to_js(&crate::hardware::totals(&i))
}

#[wasm_bindgen(js_name = ecommerceWeek)]
pub fn ecommerce_week(input: JsValue) -> Result<JsValue, JsValue> {
    let i: crate::ecommerce::WeekInput = serde_wasm_bindgen::from_value(input)?;
    to_js(&crate::ecommerce::week(&i))
}

#[wasm_bindgen(js_name = worldClimateStep)]
pub fn world_climate_step(input: JsValue) -> Result<JsValue, JsValue> {
    let i: crate::world_evolution::ClimateInput = serde_wasm_bindgen::from_value(input)?;
    to_js(&crate::world_evolution::climate_step(&i))
}

#[wasm_bindgen(js_name = worldBusinessHealthStep)]
pub fn world_business_health_step(input: JsValue) -> Result<JsValue, JsValue> {
    let i: crate::world_evolution::HealthInput = serde_wasm_bindgen::from_value(input)?;
    to_js(&crate::world_evolution::health_step(&i))
}

#[wasm_bindgen(js_name = worldUnemploymentRate)]
pub fn world_unemployment_rate(input: JsValue) -> Result<JsValue, JsValue> {
    let i: crate::world_evolution::UnemploymentInput = serde_wasm_bindgen::from_value(input)?;
    to_js(&crate::world_evolution::unemployment_rate(&i))
}

#[wasm_bindgen(js_name = environmentTimeSlot)]
pub fn environment_time_slot(input: JsValue) -> Result<JsValue, JsValue> {
    let i: crate::environment::TimeSlotInput = serde_wasm_bindgen::from_value(input)?;
    to_js(&crate::environment::time_slot_index(&i))
}

#[wasm_bindgen(js_name = environmentWeightedIndex)]
pub fn environment_weighted_index(input: JsValue) -> Result<JsValue, JsValue> {
    let i: crate::environment::WeightedInput = serde_wasm_bindgen::from_value(input)?;
    to_js(&crate::environment::weighted_index(&i))
}

#[wasm_bindgen(js_name = environmentEventPasses)]
pub fn environment_event_passes(input: JsValue) -> Result<JsValue, JsValue> {
    let i: crate::environment::EventChanceInput = serde_wasm_bindgen::from_value(input)?;
    to_js(&crate::environment::event_passes(&i))
}

#[wasm_bindgen(js_name = environmentEventIndex)]
pub fn environment_event_index(input: JsValue) -> Result<JsValue, JsValue> {
    let i: crate::environment::EventPickInput = serde_wasm_bindgen::from_value(input)?;
    to_js(&crate::environment::event_index(&i))
}

#[wasm_bindgen(js_name = newsRollProbability)]
pub fn news_roll_probability(input: JsValue) -> Result<JsValue, JsValue> {
    let i: crate::news::ProbabilityInput = serde_wasm_bindgen::from_value(input)?;
    to_js(&crate::news::roll_probability(&i))
}

#[wasm_bindgen(js_name = relationshipEmotionalModifier)]
pub fn relationship_emotional_modifier(input: JsValue) -> Result<JsValue, JsValue> {
    let i: crate::relationship::ModifierInput = serde_wasm_bindgen::from_value(input)?;
    to_js(&crate::relationship::emotional_modifier(&i))
}

#[wasm_bindgen(js_name = dayPhaseForSlot)]
pub fn day_phase_for_slot_js(slot: f64) -> Result<JsValue, JsValue> {
    to_js(&crate::day_phase::day_phase_for_slot(slot))
}

#[wasm_bindgen(js_name = jealousyIncrease)]
pub fn jealousy_increase(input: JsValue) -> Result<JsValue, JsValue> {
    let i: crate::jealousy::IncreaseInput = serde_wasm_bindgen::from_value(input)?;
    to_js(&crate::jealousy::increase(&i))
}

#[wasm_bindgen(js_name = jealousyReduce)]
pub fn jealousy_reduce(input: JsValue) -> Result<JsValue, JsValue> {
    let i: crate::jealousy::ReduceInput = serde_wasm_bindgen::from_value(input)?;
    to_js(&crate::jealousy::reduce(&i))
}

#[wasm_bindgen(js_name = roommateRentSplit)]
pub fn roommate_rent_split(input: JsValue) -> Result<JsValue, JsValue> {
    let i: crate::rent_split::SplitInput = serde_wasm_bindgen::from_value(input)?;
    to_js(&crate::rent_split::split(&i))
}

#[wasm_bindgen(js_name = romanceClampScore)]
pub fn romance_clamp_score(value: f64) -> f64 {
    crate::romance::clamp_score(value)
}

#[wasm_bindgen(js_name = recentNetLoss)]
pub fn recent_net_loss(deltas: JsValue) -> Result<f64, JsValue> {
    let d: Vec<f64> = serde_wasm_bindgen::from_value(deltas)?;
    Ok(crate::recent_drop::net_loss(&d))
}

#[wasm_bindgen(js_name = dialogueCompare)]
pub fn dialogue_compare(op: &str, value: f64, limit: f64) -> bool {
    crate::dialogue_compare::compare(op, value, limit)
}

#[wasm_bindgen(js_name = breakdownTriggers)]
pub fn breakdown_triggers(input: JsValue) -> Result<JsValue, JsValue> {
    let i: crate::breakdown_triggers::TriggerInput = serde_wasm_bindgen::from_value(input)?;
    to_js(&crate::breakdown_triggers::triggers(&i))
}

#[wasm_bindgen(js_name = relationshipStageIndex)]
pub fn relationship_stage_index(level: f64) -> usize {
    crate::relationship_stage::stage_index(level)
}

#[wasm_bindgen(js_name = romanceDateGate)]
pub fn romance_date_gate(input: JsValue) -> Result<JsValue, JsValue> {
    let i: crate::romance_date::GateInput = serde_wasm_bindgen::from_value(input)?;
    to_js(&crate::romance_date::gate(&i))
}

#[wasm_bindgen(js_name = romanceMilestones)]
pub fn romance_milestones(input: JsValue) -> Result<JsValue, JsValue> {
    let i: crate::romance_milestones::MilestoneInput = serde_wasm_bindgen::from_value(input)?;
    to_js(&crate::romance_milestones::milestones(&i))
}

#[wasm_bindgen(js_name = romanceProjectBonus)]
pub fn romance_project_bonus(input: JsValue) -> Result<JsValue, JsValue> {
    let i: crate::romance_project::BonusInput = serde_wasm_bindgen::from_value(input)?;
    Ok(JsValue::from_f64(crate::romance_project::project_bonus(&i)))
}

#[wasm_bindgen(js_name = romanceDivorceCost)]
pub fn romance_divorce_cost(money: f64) -> f64 {
    crate::romance::divorce_cost(money)
}

#[wasm_bindgen(js_name = relationshipChange)]
pub fn relationship_change(input: JsValue) -> Result<JsValue, JsValue> {
    let i: crate::relationship::ChangeInput = serde_wasm_bindgen::from_value(input)?;
    to_js(&crate::relationship::relationship_change(&i))
}

#[wasm_bindgen(js_name = libraryEffects)]
pub fn library_effects(input: JsValue) -> Result<JsValue, JsValue> {
    let i: library::LibraryInput = serde_wasm_bindgen::from_value(input)?;
    to_js(&library::effects(&i))
}

#[wasm_bindgen(js_name = contractBonusConditionMet)]
pub fn contract_bonus_condition_met(input: JsValue) -> Result<bool, JsValue> {
    let i: contract::BonusInput = serde_wasm_bindgen::from_value(input)?;
    Ok(contract::bonus_condition_met(&i))
}

#[wasm_bindgen(js_name = contractWorkAmount)]
pub fn contract_work_amount(
    work: f64,
    is_cleaning: bool,
    stage_multiplier: f64,
    bug_chance: f64,
    roll: f64,
) -> Result<JsValue, JsValue> {
    to_js(&contract::work_amount(
        work,
        is_cleaning,
        stage_multiplier,
        bug_chance,
        roll,
    ))
}

#[wasm_bindgen(js_name = projectWorkTick)]
pub fn project_work_tick(input: JsValue) -> Result<JsValue, JsValue> {
    let i: project::TickInput = serde_wasm_bindgen::from_value(input)?;
    to_js(&project::work_tick(&i))
}

#[wasm_bindgen(js_name = contractPayout)]
pub fn contract_payout(
    base_pay: f64,
    multipliers: Vec<f64>,
    met: Vec<u8>,
    early_bonus: f64,
) -> Result<JsValue, JsValue> {
    to_js(&contract::payout(base_pay, &multipliers, &met, early_bonus))
}

#[wasm_bindgen(js_name = utilsClamp)]
pub fn utils_clamp(value: f64, min: f64, max: f64) -> f64 {
    crate::numeric_utils::clamp(value, min, max)
}

#[wasm_bindgen(js_name = utilsLerp)]
pub fn utils_lerp(start: f64, end: f64, t: f64) -> f64 {
    crate::numeric_utils::lerp(start, end, t)
}

#[wasm_bindgen(js_name = utilsMapRange)]
pub fn utils_map_range(value: f64, in_min: f64, in_max: f64, out_min: f64, out_max: f64) -> f64 {
    crate::numeric_utils::map_range(value, in_min, in_max, out_min, out_max)
}

#[wasm_bindgen(js_name = utilsFormatDuration)]
pub fn utils_format_duration(ms: f64) -> String {
    crate::numeric_utils::format_duration(ms)
}

#[wasm_bindgen(js_name = utilsIsPositive)]
pub fn utils_is_positive(value: f64) -> bool {
    crate::numeric_utils::is_positive(value)
}

#[wasm_bindgen(js_name = utilsIsNonNegative)]
pub fn utils_is_non_negative(value: f64) -> bool {
    crate::numeric_utils::is_non_negative(value)
}

#[wasm_bindgen(js_name = utilsIsInRange)]
pub fn utils_is_in_range(value: f64, min: f64, max: f64) -> bool {
    crate::numeric_utils::is_in_range(value, min, max)
}

#[wasm_bindgen(js_name = bossDifficultyFactor)]
pub fn boss_difficulty_factor(difficulty: f64, change: f64) -> f64 {
    crate::boss_evaluation::difficulty_factor(difficulty, change)
}

#[wasm_bindgen(js_name = bossSatisfactionChange)]
pub fn boss_satisfaction_change(quality: f64, on_time: bool, difficulty: f64) -> f64 {
    crate::boss_evaluation::satisfaction_change(quality, on_time, difficulty)
}

#[wasm_bindgen(js_name = bossSatisfactionAfter)]
pub fn boss_satisfaction_after(current: f64, change: f64) -> f64 {
    crate::boss_evaluation::satisfaction_after(current, change)
}

#[wasm_bindgen(js_name = bossDifficulty)]
pub fn boss_difficulty(demand_level: f64) -> f64 {
    crate::boss_difficulty::difficulty(demand_level)
}

#[wasm_bindgen(js_name = bossDeadlineDays)]
pub fn boss_deadline_days(demand_level: f64, task_frequency: f64, competition: f64) -> f64 {
    crate::boss_difficulty::deadline_days(demand_level, task_frequency, competition)
}

#[wasm_bindgen(js_name = taskDifficultyForRank)]
pub fn task_difficulty_for_rank(rank_index: f64) -> f64 {
    crate::task_difficulty::difficulty_for_rank(rank_index)
}

#[wasm_bindgen(js_name = taskPotentialReward)]
pub fn task_potential_reward(salary_multiplier: f64, difficulty: f64) -> f64 {
    crate::task_difficulty::potential_reward(salary_multiplier, difficulty)
}

#[wasm_bindgen(js_name = workBossAfterTask)]
pub fn work_boss_after_task(stars: f64, relationship: f64, readiness: f64) -> Vec<f64> {
    crate::work_feedback::boss_after_task(stars, relationship, readiness).to_vec()
}

#[wasm_bindgen(js_name = companyTaskProgress)]
pub fn company_task_progress(total_days: f64, assigned: f64, difficulty: f64, productivity: f64) -> f64 {
    crate::company_progress::task_progress(total_days, assigned, difficulty, productivity)
}

#[wasm_bindgen(js_name = companyEffectiveProductivity)]
pub fn company_effective_productivity(productivity: f64, satisfaction: f64) -> f64 {
    crate::company_productivity::effective_productivity(productivity, satisfaction)
}

#[wasm_bindgen(js_name = companySatisfactionStep)]
pub fn company_satisfaction_step(current: f64, delta: f64) -> f64 {
    crate::company_week::satisfaction_step(current, delta)
}

#[wasm_bindgen(js_name = companyRetainerRevenue)]
pub fn company_retainer_revenue(budget: f64, satisfaction: f64) -> f64 {
    crate::company_week::retainer_revenue(budget, satisfaction)
}

#[wasm_bindgen(js_name = companyHireSalary)]
pub fn company_hire_salary(skill_levels: &[f64], experience: f64) -> f64 {
    crate::company_salary::hire_salary(skill_levels, experience)
}

#[wasm_bindgen(js_name = companyHireProductivity)]
pub fn company_hire_productivity(skill_levels: &[f64], skill_points: f64, min_productivity: f64) -> f64 {
    crate::company_hire_productivity::hire_productivity(skill_levels, skill_points, min_productivity)
}

#[wasm_bindgen(js_name = eventAbsoluteDay)]
pub fn event_absolute_day(year: f64, month: f64, day: f64) -> f64 {
    crate::event_calendar::absolute_day(year, month, day)
}

#[wasm_bindgen(js_name = eventDayOfYearToDate)]
pub fn event_day_of_year_to_date(day_of_year: f64) -> Vec<f64> {
    crate::event_calendar::day_of_year_to_date(day_of_year).to_vec()
}

#[wasm_bindgen(js_name = eventNextRecurringDay)]
pub fn event_next_recurring_day(month: f64, day: f64, from_day: f64) -> f64 {
    crate::event_calendar::next_recurring_day(month, day, from_day)
}

#[wasm_bindgen(js_name = eventNpcAvailable)]
pub fn event_npc_available(key: &str, share: f64) -> bool {
    crate::event_npc::npc_available(key, share)
}

#[wasm_bindgen(js_name = eventNpcAvailabilityMerge)]
pub fn event_npc_availability_merge(prev: f64, next: f64) -> f64 {
    crate::event_npc::merge_availability(prev, next)
}

#[wasm_bindgen(js_name = eventCrashSeverity)]
pub fn event_crash_severity(r: f64) -> f64 {
    crate::event_market::crash_severity(r)
}

#[wasm_bindgen(js_name = eventBullBoost)]
pub fn event_bull_boost(r: f64) -> f64 {
    crate::event_market::bull_boost(r)
}

#[wasm_bindgen(js_name = eventRandomDay)]
pub fn event_random_day(r: f64) -> f64 {
    crate::event_market::random_day(r)
}

#[wasm_bindgen(js_name = crimePaperGain)]
pub fn crime_paper_gain(before: f64, after: f64, owned: f64) -> f64 {
    crate::crime_paper_gain::paper_gain(before, after, owned)
}

#[wasm_bindgen(js_name = ideProjectPay)]
pub fn ide_project_pay(base_pay: f64, quality: f64) -> f64 {
    crate::ide_payout::project_pay(base_pay, quality)
}

#[wasm_bindgen(js_name = ideXpPerSkill)]
pub fn ide_xp_per_skill(difficulty: f64, quality: f64, skill_count: f64) -> f64 {
    crate::ide_payout::xp_per_skill(difficulty, quality, skill_count)
}

#[wasm_bindgen(js_name = ideQualityCap)]
pub fn ide_quality_cap(quality: f64) -> f64 {
    crate::ide_payout::quality_cap(quality)
}

#[wasm_bindgen(js_name = aiNextThreshold)]
pub fn ai_next_threshold(threshold: f64) -> f64 {
    crate::ai::next_threshold(threshold)
}

#[wasm_bindgen(js_name = aiThresholdForLevel)]
pub fn ai_threshold_for_level(level: f64) -> f64 {
    crate::ai::threshold_for_level(level)
}

#[wasm_bindgen(js_name = aiEpochForProgress)]
pub fn ai_epoch_for_progress(progress: f64, epochs: f64) -> f64 {
    crate::ai::epoch_for_progress(progress, epochs)
}

#[wasm_bindgen(js_name = githubStatGain)]
pub fn github_stat_gain(xp: f64) -> f64 {
    crate::issue_xp::stat_gain(xp)
}

#[wasm_bindgen(js_name = rankProgress)]
pub fn rank_progress_wasm(reputation: f64, current_req: f64, next_req: f64) -> f64 {
    crate::rank_progress::rank_progress(reputation, current_req, next_req)
}

#[wasm_bindgen(js_name = portfolioProfitPercent)]
pub fn portfolio_profit_percent(profit: f64, initial_investment: f64) -> f64 {
    crate::portfolio_profit::profit_percent(profit, initial_investment)
}

#[wasm_bindgen(js_name = ideCooldownRemaining)]
pub fn ide_cooldown_remaining(last_day: f64, cooldown: f64, today: f64) -> f64 {
    crate::ide_payout::cooldown_remaining(last_day, cooldown, today)
}

#[wasm_bindgen(js_name = environmentEnergyAfterBoost)]
pub fn environment_energy_after_boost(energy: f64, max: f64, boost: f64) -> f64 {
    crate::environment::energy_after_boost(energy, max, boost)
}

#[wasm_bindgen(js_name = breakdownClampQte)]
pub fn breakdown_clamp_qte(v: f64, min: f64, max: f64) -> f64 {
    crate::breakdown_triggers::clamp_qte(v, min, max)
}

#[wasm_bindgen(js_name = playerAge)]
pub fn player_age_wasm(start_age: f64, days: f64) -> f64 {
    crate::player_age::player_age(start_age, days)
}

#[wasm_bindgen(js_name = giftGainRounded)]
pub fn gift_gain_rounded(gain: f64) -> f64 {
    crate::gift_gain::round_tenth(gain)
}

#[wasm_bindgen(js_name = heatDisplay)]
pub fn heat_display_wasm(heat: f64) -> f64 {
    crate::heat_meter::heat_display(heat)
}

#[wasm_bindgen(js_name = creditAvailableFormula)]
pub fn credit_available_formula(reputation: f64, credit_score: f64, loan: f64) -> f64 {
    crate::bank_credit::available_credit(reputation, credit_score, loan)
}

#[wasm_bindgen(js_name = stagePercent)]
pub fn stage_percent_wasm(progress: f64, max_progress: f64) -> f64 {
    crate::stage_percent::stage_percent(progress, max_progress)
}

#[wasm_bindgen(js_name = libraryRankMet)]
pub fn library_rank_met_wasm(rank_index: f64, req_level: f64) -> bool {
    crate::library_rank::rank_met(rank_index, req_level)
}

#[wasm_bindgen(js_name = mapFeatureCount)]
pub fn map_feature_count_wasm(span_x: f64, span_y: f64, divisor: f64) -> f64 {
    crate::map_feature_count::feature_count(span_x, span_y, divisor)
}

#[wasm_bindgen(js_name = mapSlotsForRoute)]
pub fn map_slots_for_route_wasm(path_len: f64, tiles: f64) -> f64 {
    crate::map_route_slots::slots_for_route(path_len, tiles)
}

#[wasm_bindgen(js_name = npcWeekIndex)]
pub fn npc_week_index_wasm(total_days: f64) -> f64 {
    crate::npc_week::week_index(total_days)
}

#[wasm_bindgen(js_name = timeRemainingSlots)]
pub fn time_remaining_slots_wasm(time_slot: f64) -> f64 {
    crate::remaining_slots::remaining_slots(time_slot)
}

#[wasm_bindgen(js_name = zonePointInBounds)]
pub fn zone_point_in_bounds_wasm(x: f64, y: f64, min_x: f64, max_x: f64, min_y: f64, max_y: f64) -> bool {
    crate::zone_bounds::point_in_bounds(x, y, min_x, max_x, min_y, max_y)
}

// Flat f64 arguments mirror the JS call site in MapZoneSystem.getZonesInRect; wasm-bindgen has no cheap struct arg.
#[allow(clippy::too_many_arguments)]
#[wasm_bindgen(js_name = zoneRectsOverlap)]
pub fn zone_rects_overlap_wasm(
    a_min_x: f64,
    a_max_x: f64,
    a_min_y: f64,
    a_max_y: f64,
    min_x: f64,
    max_x: f64,
    min_y: f64,
    max_y: f64,
) -> bool {
    use crate::zone_bounds::{Bounds, rects_overlap};
    rects_overlap(
        Bounds {
            min_x: a_min_x,
            max_x: a_max_x,
            min_y: a_min_y,
            max_y: a_max_y,
        },
        Bounds {
            min_x,
            max_x,
            min_y,
            max_y,
        },
    )
}

#[wasm_bindgen(js_name = newsWeekIndex)]
pub fn news_week_index_wasm(total_days: f64) -> f64 {
    crate::weekly_news::week_index(total_days)
}

#[wasm_bindgen(js_name = newsWeekNumber)]
pub fn news_week_number_wasm(total_days: f64) -> f64 {
    crate::weekly_news::week_number(total_days)
}

#[wasm_bindgen(js_name = newsHeadlineSlot)]
pub fn news_headline_slot_wasm(week: f64) -> f64 {
    crate::weekly_news::headline_slot(week)
}

#[wasm_bindgen(js_name = newsStoryIndex)]
pub fn news_story_index_wasm(week: f64) -> f64 {
    crate::weekly_news::story_index(week)
}

#[wasm_bindgen(js_name = newsDecisionRecent)]
pub fn news_decision_recent_wasm(current_week: f64, decision_week: f64) -> bool {
    crate::weekly_news::decision_recent(current_week, decision_week)
}

#[wasm_bindgen(js_name = newsDecisionStory)]
pub fn news_decision_story_wasm(band: &str, choice: &str, decision_id: &str) -> i32 {
    crate::weekly_news::decision_story(band, choice, decision_id)
}

#[wasm_bindgen(js_name = newsWorldChanges)]
pub fn news_world_changes_wasm(week: f64) -> u32 {
    crate::weekly_news::world_changes(week)
}

#[wasm_bindgen(js_name = newsMarketShiftBooms)]
pub fn news_market_shift_booms_wasm(draw: f64) -> bool {
    crate::weekly_news::market_shift_booms(draw)
}

#[wasm_bindgen(js_name = newsMarketShiftMagnitude)]
pub fn news_market_shift_magnitude_wasm(draw: f64) -> f64 {
    crate::weekly_news::market_shift_magnitude(draw)
}

#[wasm_bindgen(js_name = newsNewLocationIndex)]
pub fn news_new_location_index_wasm(week: f64, count: f64) -> f64 {
    crate::weekly_news::new_location_index(week, count)
}

#[wasm_bindgen(js_name = newsWeekChange)]
pub fn news_week_change_wasm(price: f64, base: f64) -> f64 {
    crate::weekly_news::week_change(price, base)
}

#[wasm_bindgen(js_name = newsMean)]
pub fn news_mean_wasm(values: Vec<f64>, or_zero: bool) -> f64 {
    crate::weekly_news::mean(&values, or_zero)
}

#[wasm_bindgen(js_name = newsTrend)]
pub fn news_trend_wasm(average: f64) -> i32 {
    crate::weekly_news::trend(average)
}

#[wasm_bindgen(js_name = newsStorylineSteps)]
pub fn news_storyline_steps_wasm(week: f64) -> Vec<f64> {
    crate::weekly_news::storyline_steps(week).to_vec()
}

#[wasm_bindgen(js_name = clarityPhaseForDays)]
pub fn clarity_phase_for_days_wasm(days: f64) -> u32 {
    crate::narrative_clarity::phase_for_days(days)
}

#[wasm_bindgen(js_name = clarityOpeningChapter)]
pub fn clarity_opening_chapter_wasm(days: f64) -> bool {
    crate::narrative_clarity::opening_chapter(days)
}

#[wasm_bindgen(js_name = clarityWealthBand)]
pub fn clarity_wealth_band_wasm(money: f64) -> u32 {
    crate::narrative_clarity::wealth_band(money)
}

#[wasm_bindgen(js_name = clarityEthicsBand)]
pub fn clarity_ethics_band_wasm(ethics: f64) -> i32 {
    crate::narrative_clarity::ethics_band(ethics)
}

#[wasm_bindgen(js_name = clarityExtraThemes)]
pub fn clarity_extra_themes_wasm(reputation: f64, rank: f64) -> u32 {
    crate::narrative_clarity::extra_themes(reputation, rank)
}

#[wasm_bindgen(js_name = claritySituationIndex)]
pub fn clarity_situation_index_wasm(days: f64) -> u32 {
    crate::narrative_clarity::situation_index(days)
}

#[wasm_bindgen(js_name = claritySituationNotes)]
pub fn clarity_situation_notes_wasm(money: f64, reputation: f64, ethics: f64) -> u32 {
    crate::narrative_clarity::situation_notes(money, reputation, ethics)
}

#[wasm_bindgen(js_name = clarityRelationshipTier)]
pub fn clarity_relationship_tier_wasm(relationship: f64) -> u32 {
    crate::narrative_clarity::relationship_tier(relationship)
}

#[wasm_bindgen(js_name = clarityRecommendationFocus)]
pub fn clarity_recommendation_focus_wasm(integrity: bool, corruption: bool, hard_up: bool) -> u32 {
    crate::narrative_clarity::recommendation_focus(integrity, corruption, hard_up)
}

#[wasm_bindgen(js_name = clarityCloseRelationship)]
pub fn clarity_close_relationship_wasm(relationship: f64) -> bool {
    crate::narrative_clarity::close_relationship(relationship)
}

#[wasm_bindgen(js_name = claritySocialBand)]
pub fn clarity_social_band_wasm(close: f64) -> u32 {
    crate::narrative_clarity::social_band(close)
}

#[wasm_bindgen(js_name = clarityBestChoice)]
pub fn clarity_best_choice_wasm(values: Vec<f64>) -> u32 {
    crate::narrative_clarity::best_choice(&values) as u32
}

#[wasm_bindgen(js_name = endingAtTop)]
pub fn ending_at_top_wasm(rank_index: f64, rank_count: f64) -> bool {
    crate::game_ending::at_top(rank_index, rank_count)
}

#[wasm_bindgen(js_name = endingSpeedrun)]
pub fn ending_speedrun_wasm(days: f64, top: bool) -> bool {
    crate::game_ending::speedrun(days, top)
}

#[wasm_bindgen(js_name = endingEarlyRetirement)]
pub fn ending_early_retirement_wasm(days: f64, top: bool) -> bool {
    crate::game_ending::early_retirement(days, top)
}

#[wasm_bindgen(js_name = endingEthics)]
pub fn ending_ethics_ending_wasm(top: bool, ethics: f64, max_ethics: Option<f64>, min_ethics: Option<f64>) -> u32 {
    crate::game_ending::ethics_ending(top, ethics, max_ethics, min_ethics)
}

#[wasm_bindgen(js_name = endingMillionaire)]
pub fn ending_millionaire_wasm(money: f64, peak: f64) -> bool {
    crate::game_ending::millionaire(money, peak)
}

#[wasm_bindgen(js_name = endingEliteDistrict)]
pub fn ending_elite_district_wasm(end_game_unlocked: bool, days: f64) -> bool {
    crate::game_ending::elite_district(end_game_unlocked, days)
}

#[wasm_bindgen(js_name = endingPerfectionist)]
pub fn ending_perfectionist_wasm(perfect_scores: f64) -> bool {
    crate::game_ending::perfectionist(perfect_scores)
}

#[wasm_bindgen(js_name = endingCompanyOwner)]
pub fn ending_company_owner_wasm(licensed: bool, staff: f64) -> bool {
    crate::game_ending::company_owner(licensed, staff)
}

#[wasm_bindgen(js_name = endingResearchMaster)]
pub fn ending_research_master_wasm(breakthroughs: f64) -> bool {
    crate::game_ending::research_master(breakthroughs)
}

#[wasm_bindgen(js_name = endingEducationMaster)]
pub fn ending_education_master_wasm(completed: f64, total: f64, all_degrees: bool) -> bool {
    crate::game_ending::education_master(completed, total, all_degrees)
}

#[wasm_bindgen(js_name = endingHours)]
pub fn ending_ending_hours_wasm(elapsed_hours: f64, tasks_completed: f64) -> f64 {
    crate::game_ending::ending_hours(elapsed_hours, tasks_completed)
}

#[wasm_bindgen(js_name = endingTrackMarks)]
pub fn ending_track_marks_wasm(
    money: f64,
    peak: f64,
    at_top: bool,
    ethics: f64,
    max_ethics: Option<f64>,
    min_ethics: Option<f64>,
) -> Result<JsValue, JsValue> {
    to_js(&crate::game_ending::track_marks(
        money, peak, at_top, ethics, max_ethics, min_ethics,
    ))
}

#[wasm_bindgen(js_name = endingCompanyStaffTarget)]
pub fn ending_company_staff_target_wasm() -> f64 {
    crate::game_ending::COMPANY_STAFF_TARGET
}

#[wasm_bindgen(js_name = worldEventExpiryDay)]
pub fn world_event_expiry_day_wasm(day: f64, duration: f64) -> f64 {
    crate::world_event_timing::expiry_day(day, duration)
}

#[wasm_bindgen(js_name = worldEventStillRunning)]
pub fn world_event_still_running_wasm(today: f64, expiry: f64) -> bool {
    crate::world_event_timing::still_running(today, expiry)
}

#[wasm_bindgen(js_name = stockIndexChange)]
pub fn stock_index_change_wasm(value: f64, previous: f64) -> Vec<f64> {
    crate::stock_helpers::index_change(value, previous).to_vec()
}

#[wasm_bindgen(js_name = stockPercentShown)]
pub fn stock_percent_shown_wasm(pct: f64) -> f64 {
    crate::stock_helpers::percent_shown(pct).0
}

#[wasm_bindgen(js_name = stockPercentPositive)]
pub fn stock_percent_positive_wasm(pct: f64) -> bool {
    crate::stock_helpers::percent_shown(pct).1
}

#[wasm_bindgen(js_name = stockVolumeUnit)]
pub fn stock_volume_unit_wasm(volume: f64) -> Vec<f64> {
    crate::stock_helpers::volume_unit(volume).to_vec()
}

#[wasm_bindgen(js_name = stockShadyUnlocked)]
pub fn stock_shady_unlocked_wasm(ethics: f64) -> bool {
    crate::stock_helpers::shady_unlocked(ethics)
}

#[wasm_bindgen(js_name = stockArrest)]
pub fn stock_arrest_wasm(reduction: f64, reputation: f64, money: f64) -> Result<JsValue, JsValue> {
    to_js(&crate::stock_helpers::arrest(reduction, reputation, money))
}

#[wasm_bindgen(js_name = stockInJail)]
pub fn stock_in_jail_wasm(sentence: f64) -> bool {
    crate::stock_helpers::in_jail(sentence)
}

#[wasm_bindgen(js_name = stockSentenceDone)]
pub fn stock_sentence_done_wasm(sentence: f64) -> bool {
    crate::stock_helpers::sentence_done(sentence)
}

#[wasm_bindgen(js_name = stockCanBribe)]
pub fn stock_can_bribe_wasm(money: f64) -> bool {
    crate::stock_helpers::can_bribe(money)
}

#[wasm_bindgen(js_name = stockBribeWorks)]
pub fn stock_bribe_works_wasm(draw: f64) -> bool {
    crate::stock_helpers::bribe_works(draw)
}

#[wasm_bindgen(js_name = stockBribeTerms)]
pub fn stock_bribe_terms_wasm() -> Vec<f64> {
    vec![crate::stock_helpers::BRIBE_COST, crate::stock_helpers::BRIBE_FAIL_DAYS]
}

#[wasm_bindgen(js_name = dialogueStageForLevel)]
pub fn dialogue_stage_for_level_wasm(level: f64) -> String {
    crate::dialogue_thresholds::dialogue_stage_for_level(level).to_string()
}

#[wasm_bindgen(js_name = npcAgeGroup)]
pub fn npc_age_group_wasm(age: f64) -> String {
    crate::dialogue_thresholds::age_group(age).to_string()
}

#[wasm_bindgen(js_name = researchPhaseReached)]
pub fn research_phase_reached_wasm(current: i32, required: i32) -> bool {
    crate::research_notify::phase_reached(current, required)
}

#[wasm_bindgen(js_name = researchPaperDue)]
pub fn research_paper_due_wasm(
    current_day: f64,
    unlock_day: f64,
    requires_phase: bool,
    has_phase: bool,
    reached: bool,
) -> bool {
    crate::research_notify::paper_due(current_day, unlock_day, requires_phase, has_phase, reached)
}

#[wasm_bindgen(js_name = researchReadXp)]
pub fn research_read_xp_wasm(breakthrough: bool) -> f64 {
    crate::research_notify::read_xp(breakthrough)
}

#[wasm_bindgen(js_name = dirtyDataIsCaught)]
pub fn dirty_data_is_caught_wasm(roll: f64, risk: f64) -> bool {
    crate::dirty_data::is_caught(roll, risk)
}

#[wasm_bindgen(js_name = dirtyDataCaughtReputationDelta)]
pub fn dirty_data_caught_reputation_delta_wasm(delta: f64) -> f64 {
    crate::dirty_data::caught_reputation_delta(delta)
}

#[wasm_bindgen(js_name = dirtyDataReputationAfter)]
pub fn dirty_data_reputation_after_wasm(current: f64, delta: f64) -> f64 {
    crate::dirty_data::reputation_after(current, delta)
}

#[wasm_bindgen(js_name = workReputationForTask)]
pub fn work_reputation_for_task_wasm(explicit: f64, difficulty: f64) -> f64 {
    crate::work_catalog::reputation_for_task(explicit, difficulty)
}

#[wasm_bindgen(js_name = workExperienceTotal)]
pub fn work_experience_total_wasm(total: f64) -> f64 {
    crate::work_catalog::experience_total(total)
}

#[wasm_bindgen(js_name = workExperienceShare)]
pub fn work_experience_share_wasm(total: f64, count: f64, index: f64) -> f64 {
    crate::work_catalog::experience_share(total, count, index)
}

#[wasm_bindgen(js_name = projectTickAdvancesTime)]
pub fn project_tick_advances_time_wasm(tick: f64) -> bool {
    crate::project_helpers::tick_advances_time(tick)
}

#[wasm_bindgen(js_name = projectBugFound)]
pub fn project_bug_found_wasm(draw: f64) -> bool {
    crate::project_helpers::bug_found(draw)
}

#[wasm_bindgen(js_name = projectTickPower)]
pub fn project_tick_power_wasm(has_stats: bool, intelligence: f64, task_speed: f64) -> f64 {
    crate::project_helpers::tick_power(has_stats, intelligence, task_speed)
}

#[wasm_bindgen(js_name = projectCanPayTraining)]
pub fn project_can_pay_training_wasm(money: f64) -> bool {
    crate::project_helpers::can_pay_training(money)
}

#[wasm_bindgen(js_name = projectOfficeUpgrade)]
pub fn project_office_upgrade_wasm(current: f64, office_count: f64, next_price: f64, money: f64) -> u32 {
    crate::project_helpers::office_upgrade(current, office_count, next_price, money)
}

#[wasm_bindgen(js_name = projectAiXpPercent)]
pub fn project_ai_xp_percent_wasm(xp: f64, to_next: f64) -> f64 {
    crate::project_helpers::ai_xp_percent(xp, to_next)
}

#[wasm_bindgen(js_name = projectStatPercent)]
pub fn project_stat_percent_wasm(value: f64, max_level: f64) -> f64 {
    crate::project_helpers::stat_percent(value, max_level)
}

#[wasm_bindgen(js_name = projectSessionClock)]
pub fn project_session_clock_wasm(tick: f64) -> Vec<f64> {
    crate::project_helpers::session_clock(tick).to_vec()
}

#[wasm_bindgen(js_name = projectTrainingPoints)]
pub fn project_training_points_wasm(banked: f64) -> Vec<f64> {
    crate::project_helpers::training_points(banked).to_vec()
}

#[wasm_bindgen(js_name = projectTerms)]
pub fn project_terms_wasm() -> Vec<f64> {
    use crate::project_helpers::*;
    vec![WORK_ENERGY, WORK_HOURS, TICKS_PER_HOUR, TRAIN_ENERGY, TRAIN_COST]
}

#[wasm_bindgen(js_name = mapGridIsValidCoord)]
pub fn map_grid_is_valid_coord_wasm(x: f64, y: f64, max_x: f64, max_y: f64) -> bool {
    crate::map_grid::is_valid_grid_coord(x, y, max_x, max_y)
}

#[wasm_bindgen(js_name = mapGridClampAxis)]
pub fn map_grid_clamp_axis_wasm(v: f64, max: f64) -> f64 {
    crate::map_grid::clamp_grid_axis(v, max)
}

#[wasm_bindgen(js_name = mapGridInCircle)]
pub fn map_grid_in_circle_wasm(dx: f64, dy: f64, radius: f64) -> bool {
    crate::map_grid::in_grid_circle(dx, dy, radius)
}

#[wasm_bindgen(js_name = visualMilestoneReached)]
pub fn visual_milestone_reached_wasm(value: f64, threshold: f64) -> bool {
    crate::visual_progression::milestone_reached(value, threshold)
}

#[wasm_bindgen(js_name = visualTotalSkillPoints)]
pub fn visual_total_skill_points_wasm(values: Vec<f64>) -> f64 {
    crate::visual_progression::total_skill_points(&values)
}

#[wasm_bindgen(js_name = visualCurrentTier)]
pub fn visual_current_tier_wasm(mid: bool, premium: bool) -> u32 {
    crate::visual_progression::current_tier(mid, premium)
}

#[wasm_bindgen(js_name = visualBackdrop)]
pub fn visual_backdrop_wasm(tier: i32) -> u32 {
    crate::visual_progression::backdrop(tier)
}

#[wasm_bindgen(js_name = mapRoadWidthOffsets)]
pub fn map_road_width_offsets_wasm(width: f64) -> Vec<f64> {
    crate::map_road::width_offsets(width)
}

#[wasm_bindgen(js_name = mapRoadIntersectionType)]
pub fn map_road_intersection_type_wasm(hx0: f64, hx1: f64, hy: f64, vx: f64, vy0: f64, vy1: f64) -> String {
    crate::map_road::intersection_type(hx0, hx1, hy, vx, vy0, vy1).to_string()
}

#[wasm_bindgen(js_name = dialogueDepth)]
pub fn dialogue_depth_wasm(level: f64) -> u32 {
    crate::enhanced_dialogue::depth(level)
}

#[wasm_bindgen(js_name = dialogueGreetingBand)]
pub fn dialogue_greeting_band_wasm(level: f64) -> u32 {
    crate::enhanced_dialogue::greeting_band(level)
}

#[wasm_bindgen(js_name = dialogueAnswerBand)]
pub fn dialogue_answer_band_wasm(level: f64) -> u32 {
    crate::enhanced_dialogue::answer_band(level)
}

#[wasm_bindgen(js_name = dialogueRevealUnlocked)]
pub fn dialogue_reveal_unlocked_wasm(level: f64, required: f64) -> bool {
    crate::enhanced_dialogue::reveal_unlocked(level, required)
}

#[wasm_bindgen(js_name = dialoguePhaseOpen)]
pub fn dialogue_phase_open_wasm(level: f64, required: f64) -> bool {
    crate::enhanced_dialogue::phase_open(level, required)
}

#[wasm_bindgen(js_name = mapBlockCenter)]
pub fn map_block_center_wasm(min: f64, size: f64) -> f64 {
    crate::map_block::block_center(min, size)
}

#[wasm_bindgen(js_name = mapBlockFits)]
pub fn map_block_fits_wasm(width: f64, height: f64, min_width: f64, min_height: f64) -> bool {
    crate::map_block::block_fits(width, height, min_width, min_height)
}

#[wasm_bindgen(js_name = storyAct)]
pub fn story_act_wasm(days: f64, reputation: f64) -> u32 {
    crate::storyline::act(days, reputation)
}

#[wasm_bindgen(js_name = storyDecisionWeek)]
pub fn story_decision_week_wasm(days: f64) -> f64 {
    crate::storyline::decision_week(days)
}

#[wasm_bindgen(js_name = storyProgressAfter)]
pub fn story_progress_after_wasm(progress: f64, gained: f64) -> f64 {
    crate::storyline::progress_after(progress, gained)
}

#[wasm_bindgen(js_name = storyGambleWon)]
pub fn story_gamble_won_wasm(draw: f64, chance: f64) -> bool {
    crate::storyline::gamble_won(draw, chance)
}

#[wasm_bindgen(js_name = storyDemotedRank)]
pub fn story_demoted_rank_wasm(rank: f64) -> f64 {
    crate::storyline::demoted_rank(rank)
}

#[wasm_bindgen(js_name = storyInvestmentOpen)]
pub fn story_investment_open_wasm(money: f64) -> bool {
    crate::storyline::investment_open(money)
}

#[wasm_bindgen(js_name = storyCriminalOpen)]
pub fn story_criminal_open_wasm(ethics: f64) -> bool {
    crate::storyline::criminal_open(ethics)
}

#[wasm_bindgen(js_name = storyCheckDue)]
pub fn story_check_due_wasm(now: f64, last: f64, cooldown: f64) -> bool {
    crate::storyline::check_due(now, last, cooldown)
}

#[wasm_bindgen(js_name = storyDecisionCooldown)]
pub fn story_decision_cooldown_wasm() -> f64 {
    crate::storyline::DECISION_COOLDOWN_MS
}

#[wasm_bindgen(js_name = mapBuildingStart)]
pub fn map_building_start_wasm(origin: f64, block: f64, building: f64) -> f64 {
    crate::map_building::building_start(origin, block, building)
}

#[wasm_bindgen(js_name = gameplayClampSetting)]
pub fn gameplay_clamp_setting_wasm(value: f64, min: f64, max: f64) -> f64 {
    crate::gameplay_settings::clamp_setting(value, min, max)
}

#[wasm_bindgen(js_name = npcRoundGiftGain)]
pub fn npc_round_gift_gain_wasm(gain: f64) -> f64 {
    crate::npc_gift::round_gift_gain(gain)
}

#[wasm_bindgen(js_name = taskPickIndex)]
pub fn task_pick_index_wasm(draw: f64, count: f64) -> f64 {
    crate::real_world_tasks::pick_index(draw, count)
}

#[wasm_bindgen(js_name = taskStepToComplete)]
pub fn task_step_to_complete_wasm(current: f64, steps: f64, first_open: f64) -> f64 {
    crate::real_world_tasks::step_to_complete(current, steps, first_open)
}

#[wasm_bindgen(js_name = taskDone)]
pub fn task_task_done_wasm(current: f64, steps: f64) -> bool {
    crate::real_world_tasks::task_done(current, steps)
}

#[wasm_bindgen(js_name = taskHistoryDrop)]
pub fn task_history_drop_wasm(len: usize) -> usize {
    crate::real_world_tasks::history_drop(len)
}

#[wasm_bindgen(js_name = taskProgress)]
pub fn task_progress_wasm(completed: f64, steps: f64) -> f64 {
    crate::real_world_tasks::progress(completed, steps)
}

#[wasm_bindgen(js_name = dialogueTreeTier)]
pub fn dialogue_tree_tier_wasm(level: f64) -> u32 {
    crate::dialogue_tree::tier(level)
}

#[wasm_bindgen(js_name = dialogueTreeCacheLevel)]
pub fn dialogue_tree_cache_level_wasm(level: f64) -> f64 {
    crate::dialogue_tree::cache_level(level)
}

#[wasm_bindgen(js_name = dialogueTreeCacheOverflow)]
pub fn dialogue_tree_cache_overflow_wasm(size: usize, max: usize) -> usize {
    crate::dialogue_tree::cache_overflow(size, max)
}

#[wasm_bindgen(js_name = dialogueTreeTerms)]
pub fn dialogue_tree_terms_wasm() -> Vec<f64> {
    use crate::dialogue_tree::*;
    vec![MAX_CACHE as f64, TIER_LEVELS[1]]
}

#[wasm_bindgen(js_name = saveIsNewerThanSupported)]
pub fn save_is_newer_than_supported_wasm(version: f64, supported: f64) -> bool {
    crate::save_version::is_newer_than_supported(version, supported)
}

#[wasm_bindgen(js_name = saveStepsToCurrent)]
pub fn save_steps_to_current_wasm(version: f64, supported: f64) -> f64 {
    crate::save_version::steps_to_current(version, supported)
}

#[wasm_bindgen(js_name = mapVehicleSalePrice)]
pub fn map_vehicle_sale_price_wasm(price: f64) -> f64 {
    crate::map_helpers::vehicle_sale_price(price)
}

#[wasm_bindgen(js_name = mapGridPercent)]
pub fn map_grid_percent_wasm(value: f64, grid_size: f64) -> f64 {
    crate::map_helpers::grid_percent(value, grid_size)
}

#[wasm_bindgen(js_name = npcRelationshipClamp)]
pub fn npc_relationship_clamp_wasm(v: f64) -> f64 {
    crate::npc_relationship::relationship_clamp(v)
}

#[wasm_bindgen(js_name = npcRelationshipApplied)]
pub fn npc_relationship_applied_wasm(exact: f64) -> f64 {
    crate::npc_relationship::relationship_applied(exact)
}

#[wasm_bindgen(js_name = npcRelationshipCarry)]
pub fn npc_relationship_carry_wasm(exact: f64, applied: f64) -> f64 {
    crate::npc_relationship::relationship_carry(exact, applied)
}

#[wasm_bindgen(js_name = npcCarryAtBound)]
pub fn npc_carry_at_bound_wasm(level: f64, carry: f64) -> f64 {
    crate::npc_relationship::carry_at_bound(level, carry)
}

#[wasm_bindgen(js_name = npcGiftGain)]
pub fn npc_gift_gain_wasm(base: f64, rel: f64) -> f64 {
    crate::npc_relationship::gift_gain(base, rel)
}

#[wasm_bindgen(js_name = npcEthicsBlocks)]
pub fn npc_ethics_blocks_wasm(ethics: f64, required: f64) -> bool {
    crate::npc_unlock::ethics_blocks(ethics, required)
}

#[wasm_bindgen(js_name = npcNetWorth)]
pub fn npc_net_worth_wasm(money: f64, savings: f64, portfolio: f64, loan: f64) -> f64 {
    crate::npc_unlock::net_worth(money, savings, portfolio, loan)
}

#[wasm_bindgen(js_name = npcGreetingPool)]
pub fn npc_greeting_pool_wasm(relationship: f64, first_meeting: bool) -> String {
    crate::npc_greetings::POOLS[crate::npc_greetings::pool_index(relationship, first_meeting)].to_string()
}

#[wasm_bindgen(js_name = npcGreetingPick)]
pub fn npc_greeting_pick_wasm(draw: f64, len: f64) -> f64 {
    crate::npc_greetings::pick(draw, len)
}

#[wasm_bindgen(js_name = npcPersonalityGreeting)]
pub fn npc_personality_greeting_wasm(personality: &str, draw: f64) -> Option<String> {
    crate::npc_greetings::personality_greeting(personality, draw).map(str::to_string)
}

#[wasm_bindgen(js_name = npcChoiceUnlocked)]
pub fn npc_choice_unlocked_wasm(relationship: f64, required: f64) -> bool {
    crate::npc_choice::choice_unlocked(relationship, required)
}

#[wasm_bindgen(js_name = npcChoiceXpAmount)]
pub fn npc_choice_xp_amount_wasm(amount: f64) -> f64 {
    crate::npc_choice::choice_xp_amount(amount)
}

#[wasm_bindgen(js_name = npcChoiceStatGrantApplies)]
pub fn npc_choice_stat_grant_applies_wasm(amount: f64) -> bool {
    crate::npc_choice::choice_stat_grant_applies(amount)
}

#[wasm_bindgen(js_name = storyBeatRankIncreaseMet)]
pub fn story_beat_rank_increase_met_wasm(current: f64, from: Option<f64>, to: Option<f64>) -> bool {
    crate::story_beats::rank_increase_met(current, from, to)
}

#[wasm_bindgen(js_name = storyBeatAtLeast)]
pub fn story_beat_at_least_wasm(value: f64, threshold: f64) -> bool {
    crate::story_beats::at_least(value, threshold)
}

#[wasm_bindgen(js_name = storyBeatAbsAtLeast)]
pub fn story_beat_abs_at_least_wasm(value: f64, threshold: f64) -> bool {
    crate::story_beats::abs_at_least(value, threshold)
}

#[wasm_bindgen(js_name = storyBeatJobGate)]
pub fn story_beat_job_gate_wasm(has_job: bool, condition_is_false: bool) -> bool {
    crate::story_beats::job_gate(has_job, condition_is_false)
}

#[wasm_bindgen(js_name = storyBeatRank)]
pub fn story_beat_rank_wasm(required: bool, in_current_phase: bool) -> u8 {
    crate::story_beats::beat_rank(required, in_current_phase)
}

#[wasm_bindgen(js_name = eduExamPercent)]
pub fn edu_exam_percent_wasm(score: f64, total: f64) -> f64 {
    crate::education::exam_percent(score, total)
}

#[wasm_bindgen(js_name = eduExamPassed)]
pub fn edu_exam_passed_wasm(score: f64, total: f64) -> bool {
    crate::education::exam_passed(score, total)
}

#[wasm_bindgen(js_name = mapMidUnlockMet)]
pub fn map_mid_unlock_met_wasm(days: f64, reputation: f64, req_days: f64, req_reputation: f64) -> bool {
    crate::map_unlocks::mid_unlock_met(days, reputation, req_days, req_reputation)
}

#[wasm_bindgen(js_name = mapEndUnlockMet)]
pub fn map_end_unlock_met_wasm(
    days: f64,
    reputation: f64,
    money: f64,
    req_days: f64,
    req_reputation: f64,
    req_money: f64,
) -> bool {
    crate::map_unlocks::end_unlock_met(days, reputation, money, req_days, req_reputation, req_money)
}

#[wasm_bindgen(js_name = mapFollowCandidate)]
pub fn map_follow_candidate_wasm(relationship: f64) -> bool {
    crate::map_unlocks::follows_candidate(relationship)
}

#[wasm_bindgen(js_name = mapWillFollow)]
pub fn map_will_follow_wasm(relationship: f64, is_romance: bool) -> bool {
    crate::map_unlocks::will_follow(relationship, is_romance)
}

#[wasm_bindgen(js_name = npcPayoutRewarding)]
pub fn npc_payout_rewarding_wasm(money: f64, reputation: f64, xp_truthy: bool, relationship: f64) -> bool {
    crate::npc_payouts::is_rewarding(money, reputation, xp_truthy, relationship)
}

#[wasm_bindgen(js_name = npcPayoutStripped)]
pub fn npc_payout_stripped_wasm(has_flag: bool, flag_set: bool, recorded_day: Option<f64>, today: f64) -> bool {
    crate::npc_payouts::payout_stripped(has_flag, flag_set, recorded_day, today)
}

#[wasm_bindgen(js_name = npcHistoryShouldTrim)]
pub fn npc_history_should_trim_wasm(len: f64) -> bool {
    crate::npc_history::history_should_trim(len)
}

#[wasm_bindgen(js_name = locationSlotsAtLeastOne)]
pub fn location_slots_at_least_one_wasm(value: f64, fallback: f64) -> f64 {
    crate::location_detail::slots_at_least_one(value, fallback)
}

#[wasm_bindgen(js_name = locationEnergyCost)]
pub fn location_energy_cost_wasm(value: f64, fallback: f64) -> f64 {
    crate::location_detail::energy_cost_of(value, fallback)
}

#[wasm_bindgen(js_name = locationMoneyDebit)]
pub fn location_money_debit_wasm(feature_cost: f64, effect_money: f64) -> f64 {
    crate::location_detail::money_debit(feature_cost, effect_money)
}

#[wasm_bindgen(js_name = positioningIsGrid)]
pub fn positioning_is_grid_wasm(x: f64, y: f64, grid_size: f64) -> bool {
    crate::positioning::is_grid(x, y, grid_size)
}

/// 0 in-bounds grid, 1 grid out of bounds, 2 not grid.
#[wasm_bindgen(js_name = positioningClassifyLocation)]
pub fn positioning_classify_location_wasm(x: f64, y: f64) -> u8 {
    crate::positioning::classify_location(x, y) as u8
}

#[wasm_bindgen(js_name = positioningFirstOccupants)]
pub fn positioning_first_occupants_wasm(xs: &[f64], ys: &[f64]) -> Vec<i32> {
    crate::positioning::first_occupants(xs, ys)
}

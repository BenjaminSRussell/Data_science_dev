//! Core player state with its invariants. Port of the old C++ core's
//! `game_state.cpp`.

use crate::economy::MAX_RANK;

const INITIAL_MONEY: i32 = 100;
/// Money may go negative (rent/debt) but never below this (#152).
pub const MIN_MONEY: i32 = -1_000_000_000;
/// Rank math assumes reputation >= 0.
pub const MIN_REPUTATION: i32 = 0;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GameState {
    money: i32,
    reputation: i32,
    rank_index: i32,
    tasks_completed: i32,
    perfect_scores: i32,
    total_earned: i32,
}

impl Default for GameState {
    fn default() -> Self {
        Self::new()
    }
}

fn clamp_int(value: i64, lo: i32, hi: i32) -> i32 {
    value.clamp(i64::from(lo), i64::from(hi)) as i32
}

impl GameState {
    pub fn new() -> Self {
        Self {
            money: INITIAL_MONEY,
            reputation: 0,
            rank_index: 0,
            tasks_completed: 0,
            perfect_scores: 0,
            total_earned: 0,
        }
    }

    pub fn money(&self) -> i32 {
        self.money
    }
    pub fn set_money(&mut self, amount: i32) {
        self.money = clamp_int(i64::from(amount), MIN_MONEY, i32::MAX);
    }
    /// Saturates instead of overflowing (#152).
    pub fn add_money(&mut self, amount: i32) {
        self.money = clamp_int(i64::from(self.money) + i64::from(amount), MIN_MONEY, i32::MAX);
    }

    pub fn reputation(&self) -> i32 {
        self.reputation
    }
    pub fn set_reputation(&mut self, amount: i32) {
        self.reputation = clamp_int(i64::from(amount), MIN_REPUTATION, i32::MAX);
    }
    pub fn add_reputation(&mut self, amount: i32) {
        self.reputation = clamp_int(i64::from(self.reputation) + i64::from(amount), MIN_REPUTATION, i32::MAX);
    }

    pub fn rank_index(&self) -> i32 {
        self.rank_index
    }
    /// Only 0..=6 is accepted; anything else is ignored.
    pub fn set_rank_index(&mut self, index: i32) {
        if (0..=MAX_RANK).contains(&index) {
            self.rank_index = index;
        }
    }

    pub fn tasks_completed(&self) -> i32 {
        self.tasks_completed
    }
    pub fn increment_tasks_completed(&mut self) {
        self.tasks_completed = self.tasks_completed.wrapping_add(1);
    }

    pub fn perfect_scores(&self) -> i32 {
        self.perfect_scores
    }
    pub fn increment_perfect_scores(&mut self) {
        self.perfect_scores = self.perfect_scores.wrapping_add(1);
    }

    pub fn total_earned(&self) -> i32 {
        self.total_earned
    }
    /// Lifetime earnings: spending or refunds never reduce it.
    pub fn add_to_total_earned(&mut self, amount: i32) {
        if amount > 0 {
            self.total_earned = clamp_int(i64::from(self.total_earned) + i64::from(amount), 0, i32::MAX);
        }
    }

    pub fn reset(&mut self) {
        *self = Self::new();
    }

    pub fn to_json(&self) -> String {
        format!(
            "{{\"money\":{},\"reputation\":{},\"rankIndex\":{},\"tasksCompleted\":{},\"perfectScores\":{},\"totalEarned\":{}}}",
            self.money, self.reputation, self.rank_index, self.tasks_completed, self.perfect_scores, self.total_earned
        )
    }

    /// Fields that are missing or malformed keep their reset defaults; the
    /// rest go through the same invariants as the setters (#83, #152).
    pub fn load_json(&mut self, json: &str) {
        self.reset();
        if let Some(v) = read_int_field(json, "money") {
            self.set_money(v);
        }
        if let Some(v) = read_int_field(json, "reputation") {
            self.set_reputation(v);
        }
        if let Some(v) = read_int_field(json, "rankIndex") {
            self.set_rank_index(v);
        }
        if let Some(v) = read_int_field(json, "tasksCompleted") {
            self.tasks_completed = v.max(0);
        }
        if let Some(v) = read_int_field(json, "perfectScores") {
            self.perfect_scores = v.max(0);
        }
        if let Some(v) = read_int_field(json, "totalEarned") {
            self.total_earned = v.max(0);
        }
    }
}

/// C `isspace` in the "C" locale.
fn is_space(b: u8) -> bool {
    matches!(b, b' ' | b'\t' | b'\n' | 0x0b | 0x0c | b'\r')
}

/// The integer value of `"key":` in a flat JSON object. Only the text right
/// after the key counts (whitespace, optional '-', digits), so a non-numeric
/// value can't borrow digits from a later field; malformed or out-of-range
/// values are rejected (#83).
fn read_int_field(json: &str, key: &str) -> Option<i32> {
    let bytes = json.as_bytes();
    let needle = format!("\"{key}\"");
    let mut pos = json.find(&needle)? + needle.len();
    while pos < bytes.len() && is_space(bytes[pos]) {
        pos += 1;
    }
    if pos >= bytes.len() || bytes[pos] != b':' {
        return None;
    }
    pos += 1;
    while pos < bytes.len() && is_space(bytes[pos]) {
        pos += 1;
    }
    let negative = pos < bytes.len() && bytes[pos] == b'-';
    if negative {
        pos += 1;
    }
    let digits_start = pos;
    let mut value: i64 = 0;
    while pos < bytes.len() && bytes[pos].is_ascii_digit() {
        value = value * 10 + i64::from(bytes[pos] - b'0');
        if value > i64::from(i32::MAX) + 1 {
            return None; // overflow
        }
        pos += 1;
    }
    if pos == digits_start {
        return None; // no digits: null, string, bare '-', ...
    }
    // Must end the value: ',', '}', whitespace or end of input
    if pos < bytes.len() && bytes[pos] != b',' && bytes[pos] != b'}' && !is_space(bytes[pos]) {
        return None;
    }
    if negative {
        value = -value;
    }
    i32::try_from(value).ok()
}

#[cfg(test)]
mod tests {
    //! Ported from test/cpp/game_state_test.cpp.
    use super::*;

    fn expect_defaults(g: &GameState) {
        assert_eq!(g.money(), 100);
        assert_eq!(g.reputation(), 0);
        assert_eq!(g.rank_index(), 0);
        assert_eq!(g.tasks_completed(), 0);
        assert_eq!(g.perfect_scores(), 0);
        assert_eq!(g.total_earned(), 0);
    }

    #[test]
    fn defaults_and_reset() {
        let mut g = GameState::new();
        expect_defaults(&g);
        g.set_money(5);
        g.add_reputation(9);
        g.set_rank_index(3);
        g.increment_tasks_completed();
        g.increment_perfect_scores();
        g.add_to_total_earned(50);
        g.reset();
        expect_defaults(&g);
    }

    #[test]
    fn debt_allowed_reputation_floor_total_only_grows() {
        let mut g = GameState::new();
        g.add_money(50);
        g.add_money(-200);
        assert_eq!(g.money(), -50);
        g.set_money(1000);
        assert_eq!(g.money(), 1000);
        g.add_reputation(30);
        g.add_reputation(-40);
        assert_eq!(g.reputation(), 0);
        g.set_reputation(-5);
        assert_eq!(g.reputation(), MIN_REPUTATION);
        g.add_to_total_earned(70);
        g.add_to_total_earned(-20);
        assert_eq!(g.total_earned(), 70);
    }

    #[test]
    fn mutators_saturate_152() {
        let mut g = GameState::new();
        g.set_money(i32::MAX);
        g.add_money(1000);
        assert_eq!(g.money(), i32::MAX);
        g.set_money(i32::MIN);
        assert_eq!(g.money(), MIN_MONEY);
        g.add_money(i32::MIN);
        assert_eq!(g.money(), MIN_MONEY);
        g.set_reputation(i32::MAX);
        g.add_reputation(i32::MAX);
        assert_eq!(g.reputation(), i32::MAX);
        g.add_to_total_earned(i32::MAX);
        g.add_to_total_earned(i32::MAX);
        assert_eq!(g.total_earned(), i32::MAX);
    }

    #[test]
    fn from_json_applies_invariants_152() {
        let mut g = GameState::new();
        g.load_json(r#"{"money":-2000000000,"reputation":-7,"tasksCompleted":-3,"perfectScores":-1,"totalEarned":-9}"#);
        assert_eq!(g.money(), MIN_MONEY);
        assert_eq!(g.reputation(), 0);
        assert_eq!(g.tasks_completed(), 0);
        assert_eq!(g.perfect_scores(), 0);
        assert_eq!(g.total_earned(), 0);
    }

    #[test]
    fn set_rank_index_only_accepts_0_to_6() {
        let mut g = GameState::new();
        g.set_rank_index(4);
        assert_eq!(g.rank_index(), 4);
        g.set_rank_index(-1);
        assert_eq!(g.rank_index(), 4);
        g.set_rank_index(7);
        assert_eq!(g.rank_index(), 4);
        g.set_rank_index(6);
        assert_eq!(g.rank_index(), 6);
        g.set_rank_index(0);
        assert_eq!(g.rank_index(), 0);
    }

    #[test]
    fn counters() {
        let mut g = GameState::new();
        for _ in 0..3 {
            g.increment_tasks_completed();
        }
        g.increment_perfect_scores();
        assert_eq!(g.tasks_completed(), 3);
        assert_eq!(g.perfect_scores(), 1);
    }

    #[test]
    fn json_round_trip_with_negatives() {
        let mut a = GameState::new();
        a.set_money(-50);
        a.set_reputation(1234);
        a.set_rank_index(5);
        for _ in 0..7 {
            a.increment_tasks_completed();
        }
        a.increment_perfect_scores();
        a.add_to_total_earned(987_654);
        let mut b = GameState::new();
        b.load_json(&a.to_json());
        assert_eq!(b, a);
        assert_eq!(b.to_json(), a.to_json());
    }

    #[test]
    fn from_json_resets_missing_fields() {
        let mut g = GameState::new();
        g.set_money(999);
        g.add_reputation(50);
        g.increment_tasks_completed();
        g.load_json(r#"{"reputation":42}"#);
        assert_eq!(g.reputation(), 42);
        assert_eq!(g.money(), 100);
        assert_eq!(g.tasks_completed(), 0);
    }

    #[test]
    fn from_json_bounded_per_field_83() {
        let mut g = GameState::new();
        g.load_json(r#"{"money":null,"reputation":50}"#);
        assert_eq!((g.money(), g.reputation()), (100, 50));
        g.load_json(r#"{"money":-,"reputation":7}"#);
        assert_eq!((g.money(), g.reputation()), (100, 7));
        g.load_json(r#"{"money":"12","tasksCompleted":3}"#);
        assert_eq!((g.money(), g.tasks_completed()), (100, 3));
        g.load_json(r#"{ "money" : 250 , "rankIndex": 2 }"#);
        assert_eq!((g.money(), g.rank_index()), (250, 2));
        g.load_json(r#""perfectScores":9"#);
        assert_eq!(g.perfect_scores(), 9);
        g.load_json(r#"{"money":1.5,"reputation":12abc,"totalEarned":99999999999}"#);
        assert_eq!((g.money(), g.reputation(), g.total_earned()), (100, 0, 0));
        g.load_json(r#"{"money":2147483647,"reputation":-2147483648}"#);
        assert_eq!((g.money(), g.reputation()), (i32::MAX, MIN_REPUTATION));
        g.load_json(r#"{"reputation":2147483647}"#);
        assert_eq!(g.reputation(), i32::MAX);
        g.load_json(r#"{"rankIndex":9}"#);
        assert_eq!(g.rank_index(), 0);
        g.load_json("");
        g.load_json("garbage");
        assert_eq!(g.money(), 100);
    }
}

//! Savings, loans, interest and credit score.
//! Port of the rules in `src/js/game/BankSystem.js`.
//!
//! The JS game state stays the owner of the data: each operation takes a
//! snapshot of the fields it reads ([`BankInput`]) and returns an [`Outcome`]
//! with the fields to write back (in [`Patch`], only those the original
//! wrote) and the transactions to log, with their balances at log time.
//! Player-facing message text is built by the JS shell.

use crate::js_math;
use serde::{Deserialize, Serialize};

pub const CREDIT_SCORE_MIN: f64 = 300.0;
pub const CREDIT_SCORE_MAX: f64 = 850.0;
pub const DEFAULT_CREDIT_SCORE: f64 = 500.0;
/// A loan with no repayment for this many consecutive weeks is in default (#247).
pub const DEFAULT_AFTER_WEEKS: f64 = 4.0;

/// The game-state fields the bank reads, already coerced to numbers/booleans
/// the way the original's arithmetic and truthiness checks did.
#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BankInput {
    pub has_bank: bool,
    pub money: f64,
    pub reputation: f64,
    pub savings: f64,
    pub loan: f64,
    pub loan_interest_rate: f64,
    pub savings_interest_rate: f64,
    pub credit_score: f64,
    pub repaid_this_week: bool,
    pub missed_weeks: f64,
    pub defaulted: bool,
}

/// Fields to write back; `None` means the original left the field untouched.
#[derive(Debug, Clone, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Patch {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub money: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reputation: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub savings: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub loan: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub credit_score: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub repaid_this_week: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub missed_weeks: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub defaulted: Option<bool>,
}

/// A transaction-history entry, minus the date fields the JS shell adds.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Transaction {
    #[serde(rename = "type")]
    pub kind: &'static str,
    pub amount: f64,
    /// Loan balance for "Loan ..." types, savings balance otherwise.
    pub is_loan: bool,
    /// `None` when the operation had not written the field yet: the original
    /// logged the stored value as-is (even `null`), so the shell fills it in.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub savings_balance: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub loan_balance: Option<f64>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Error {
    InvalidAmount,
    InsufficientFunds,
    InsufficientSavings,
    NoBank,
    LimitExceeded,
    NoLoan,
}

#[derive(Debug, Clone, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Outcome {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<Error>,
    /// Credit still available, for `LimitExceeded`.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub available: Option<f64>,
    /// Amount actually repaid.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub payment: Option<f64>,
    pub paid_off: bool,
    pub patch: Patch,
    pub transactions: Vec<Transaction>,
    // processWeeklyInterest results
    #[serde(skip_serializing_if = "Option::is_none")]
    pub savings_interest: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub loan_interest: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub missed_weeks: Option<f64>,
    pub defaulted: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub over_limit: Option<bool>,
}

/// Working copy of the state that records every write in the outcome.
struct Run {
    s: BankInput,
    out: Outcome,
}

impl Run {
    fn new(s: &BankInput) -> Self {
        Self {
            s: s.clone(),
            out: Outcome::default(),
        }
    }

    fn fail(mut self, e: Error) -> Outcome {
        self.out.error = Some(e);
        self.out
    }

    fn set_money(&mut self, v: f64) {
        self.s.money = v;
        self.out.patch.money = Some(v);
    }
    fn set_savings(&mut self, v: f64) {
        self.s.savings = v;
        self.out.patch.savings = Some(v);
    }
    fn set_loan(&mut self, v: f64) {
        self.s.loan = v;
        self.out.patch.loan = Some(v);
    }
    fn set_missed_weeks(&mut self, v: f64) {
        self.s.missed_weeks = v;
        self.out.patch.missed_weeks = Some(v);
    }
    fn set_repaid(&mut self, v: bool) {
        self.s.repaid_this_week = v;
        self.out.patch.repaid_this_week = Some(v);
    }
    fn set_defaulted(&mut self, v: bool) {
        self.s.defaulted = v;
        self.out.patch.defaulted = Some(v);
    }

    fn log(&mut self, kind: &'static str, amount: f64) {
        self.out.transactions.push(Transaction {
            kind,
            amount,
            is_loan: kind.starts_with("Loan"),
            savings_balance: self.out.patch.savings,
            loan_balance: self.out.patch.loan,
        });
    }

    fn adjust_credit_score(&mut self, delta: f64) {
        let v = adjust_credit_score(&self.s, delta);
        self.s.credit_score = v;
        self.out.patch.credit_score = Some(v);
    }
}

/// isPositive treats Infinity as positive; a spendable amount must also be finite.
fn is_spendable(amount: f64) -> bool {
    amount > 0.0 && amount.is_finite()
}

/// Credit score after a change, clamped to 300-850 (#243, #1690). A
/// missing/corrupt score counts as the default.
pub fn adjust_credit_score(s: &BankInput, delta: f64) -> f64 {
    let current = if s.credit_score.is_finite() {
        s.credit_score
    } else {
        DEFAULT_CREDIT_SCORE
    };
    js_math::max(CREDIT_SCORE_MIN, js_math::min(CREDIT_SCORE_MAX, current + delta))
}

/// Borrowing limit: $1000 + $100 per reputation point, scaled by credit score.
pub fn calculate_max_loan(s: &BankInput) -> f64 {
    if !s.has_bank {
        return 0.0;
    }
    let limit = 1000.0 + js_math::or_zero(s.reputation) * 100.0;
    let score = if s.credit_score.is_finite() {
        s.credit_score
    } else {
        DEFAULT_CREDIT_SCORE
    };
    js_math::max(0.0, (limit * (score / DEFAULT_CREDIT_SCORE)).floor())
}

/// How much more the player can borrow right now (limit minus current debt).
pub fn available_credit(s: &BankInput) -> f64 {
    if !s.has_bank {
        return 0.0;
    }
    js_math::max(0.0, calculate_max_loan(s) - js_math::or_zero(s.loan))
}

pub fn deposit(s: &BankInput, amount: f64) -> Outcome {
    let mut r = Run::new(s);
    if !is_spendable(amount) {
        return r.fail(Error::InvalidAmount);
    }
    if r.s.money < amount {
        return r.fail(Error::InsufficientFunds);
    }
    if !r.s.has_bank {
        return r.fail(Error::NoBank);
    }
    r.set_money(r.s.money - amount);
    r.set_savings(r.s.savings + amount);
    r.log("Deposit", amount);
    r.out
}

pub fn withdraw(s: &BankInput, amount: f64) -> Outcome {
    let mut r = Run::new(s);
    if !is_spendable(amount) {
        return r.fail(Error::InvalidAmount);
    }
    if !r.s.has_bank {
        return r.fail(Error::NoBank);
    }
    if r.s.savings < amount {
        return r.fail(Error::InsufficientSavings);
    }
    r.set_savings(r.s.savings - amount);
    r.set_money(r.s.money + amount);
    r.log("Withdrawal", -amount);
    r.out
}

pub fn take_loan(s: &BankInput, amount: f64) -> Outcome {
    let mut r = Run::new(s);
    if !is_spendable(amount) {
        return r.fail(Error::InvalidAmount);
    }
    if !r.s.has_bank {
        return r.fail(Error::NoBank);
    }
    // The limit caps total debt, not each individual loan (#938, #1693)
    let available = available_credit(&r.s);
    if amount > available {
        r.out.available = Some(available);
        return r.fail(Error::LimitExceeded);
    }
    r.set_loan(r.s.loan + amount);
    r.set_money(r.s.money + amount);
    r.log("Loan Taken", amount);
    r.out
}

pub fn repay_loan(s: &BankInput, amount: f64) -> Outcome {
    let mut r = Run::new(s);
    if !is_spendable(amount) {
        return r.fail(Error::InvalidAmount);
    }
    if !r.s.has_bank {
        return r.fail(Error::NoBank);
    }
    if r.s.loan <= 0.0 {
        return r.fail(Error::NoLoan);
    }
    // Only the amount actually owed has to be affordable (#1382)
    let payment = js_math::min(amount, r.s.loan);
    if r.s.money < payment {
        return r.fail(Error::InsufficientFunds);
    }
    r.set_money(r.s.money - payment);
    r.set_loan(r.s.loan - payment);
    r.set_repaid(true);
    r.set_missed_weeks(0.0);
    r.log("Loan Repayment", -payment);
    r.out.payment = Some(payment);

    // Repaying builds credit; paying the loan off builds more (#243, #1690)
    let mut gain = 5.0;
    if r.s.loan <= 0.0 {
        r.set_loan(0.0);
        r.set_defaulted(false);
        gain = 25.0;
        r.out.paid_off = true;
    }
    r.adjust_credit_score(gain);
    r.out
}

/// Weekly interest on savings and loan, missed-payment and default handling.
pub fn process_weekly_interest(s: &BankInput) -> Outcome {
    let mut r = Run::new(s);
    r.out.savings_interest = Some(0.0);
    r.out.loan_interest = Some(0.0);
    if !r.s.has_bank {
        return r.out;
    }

    // Same rounding both ways, so tiny balances don't get a forced $1
    // floor on loans and $0 on savings (#1692)
    if r.s.savings > 0.0 {
        let interest = js_math::round(r.s.savings * r.s.savings_interest_rate);
        r.out.savings_interest = Some(interest);
        r.set_savings(r.s.savings + interest);
        if interest > 0.0 {
            r.log("Savings Interest", interest);
        }
    }

    if r.s.loan > 0.0 {
        let interest = js_math::round(r.s.loan * r.s.loan_interest_rate);
        r.out.loan_interest = Some(interest);
        r.set_loan(r.s.loan + interest);
        if interest > 0.0 {
            r.log("Loan Interest", interest);
        }

        // Missed weeks hurt credit; a long run without paying is a default (#247, #1690)
        if r.s.repaid_this_week {
            r.set_missed_weeks(0.0);
        } else {
            let missed = js_math::or_zero(r.s.missed_weeks) + 1.0;
            r.set_missed_weeks(missed);
            r.adjust_credit_score(-10.0);
            r.out.missed_weeks = Some(missed);
            if missed >= DEFAULT_AFTER_WEEKS && !r.s.defaulted {
                r.set_defaulted(true);
                r.adjust_credit_score(-100.0);
                let rep = js_math::max(0.0, js_math::or_zero(r.s.reputation) - 20.0);
                r.s.reputation = rep;
                r.out.patch.reputation = Some(rep);
                r.log("Loan Default", 0.0);
                r.out.defaulted = true;
            }
        }
    } else {
        r.set_missed_weeks(0.0);
    }
    r.set_repaid(false);

    // Interest can push debt past the borrowing limit; the player is then
    // simply over-limit and can't borrow more until it's paid down (#1693)
    r.out.over_limit = Some(r.s.loan > calculate_max_loan(&r.s));
    r.out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn state() -> BankInput {
        BankInput {
            has_bank: true,
            money: 1000.0,
            reputation: 5.0,
            savings: 100.0,
            loan: 0.0,
            loan_interest_rate: 0.10,
            savings_interest_rate: 0.005,
            credit_score: 500.0,
            ..Default::default()
        }
    }

    #[test]
    fn deposit_and_withdraw() {
        let o = deposit(&state(), 200.0);
        assert_eq!(o.error, None);
        assert_eq!(o.patch.money, Some(800.0));
        assert_eq!(o.patch.savings, Some(300.0));
        assert_eq!(o.transactions[0].kind, "Deposit");
        assert_eq!(deposit(&state(), 5000.0).error, Some(Error::InsufficientFunds));
        assert_eq!(deposit(&state(), f64::INFINITY).error, Some(Error::InvalidAmount));
        assert_eq!(withdraw(&state(), 101.0).error, Some(Error::InsufficientSavings));
        assert_eq!(withdraw(&state(), 50.0).transactions[0].amount, -50.0);
    }

    #[test]
    fn loans() {
        assert_eq!(calculate_max_loan(&state()), 1500.0);
        let o = take_loan(&state(), 2000.0);
        assert_eq!((o.error, o.available), (Some(Error::LimitExceeded), Some(1500.0)));
        let mut s = state();
        s.loan = 300.0;
        let o = repay_loan(&s, 500.0);
        assert_eq!(o.payment, Some(300.0));
        assert!(o.paid_off);
        assert_eq!(o.patch.credit_score, Some(525.0));
        assert_eq!(repay_loan(&state(), 10.0).error, Some(Error::NoLoan));
    }

    #[test]
    fn weekly_default_after_four_missed_weeks() {
        let mut s = state();
        s.loan = 100.0;
        s.missed_weeks = 3.0;
        let o = process_weekly_interest(&s);
        assert_eq!(o.loan_interest, Some(10.0));
        assert!(o.defaulted);
        assert_eq!(o.patch.credit_score, Some(390.0));
        assert_eq!(o.patch.reputation, Some(0.0));
        assert_eq!(o.over_limit, Some(false));
    }
}

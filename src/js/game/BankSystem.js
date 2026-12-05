/**
 * BankSystem - Handles savings, loans, and interest
 *
 * The rules are Rust (crates/ds-core/src/bank.rs). This class keeps the
 * game-state object (it owns the data until the store moves to Rust), adds
 * dates to transaction history and builds the player-facing messages.
 */

import * as core from '../wasm/core.js';

export const [CREDIT_SCORE_MIN, CREDIT_SCORE_MAX, DEFAULT_CREDIT_SCORE, DEFAULT_AFTER_WEEKS] = core.bankConstants();

const ERROR_MESSAGES = {
    invalid_amount: 'Invalid amount',
    insufficient_funds: 'Insufficient funds',
    insufficient_savings: 'Insufficient savings',
    no_bank: 'Bank system not initialized',
    no_loan: 'No active loan'
};

// Only real numbers can be spent; anything else is an invalid amount
const asAmount = (amount) => (typeof amount === 'number' ? amount : NaN);

const BANK_FIELDS = ['savings', 'loan', 'creditScore', 'repaidThisWeek', 'missedWeeks', 'defaulted'];

export class BankSystem {
    constructor(gameState) {
        this.gameState = gameState;

        // Default bank state if not exists
        if (!this.gameState.bank) {
            this.gameState.bank = {
                savings: 0,
                loan: 0,
                loanInterestRate: 0.10, // 10% weekly initial
                savingsInterestRate: 0.005, // 0.5% weekly
                creditScore: 500, // 300-850
                transactionHistory: []
            };
        }
    }

    /** The fields the Rust rules read, coerced like the original arithmetic did */
    snapshot() {
        const gs = this.gameState;
        const bank = gs.bank;
        return {
            hasBank: !!bank,
            money: Number(gs.money),
            reputation: Number(gs.reputation),
            savings: Number(bank?.savings),
            loan: Number(bank?.loan),
            loanInterestRate: Number(bank?.loanInterestRate),
            savingsInterestRate: Number(bank?.savingsInterestRate),
            creditScore: Number(bank?.creditScore),
            repaidThisWeek: !!bank?.repaidThisWeek,
            missedWeeks: Number(bank?.missedWeeks),
            defaulted: !!bank?.defaulted
        };
    }

    /** Write a Rust outcome back: patched fields, then logged transactions */
    apply(outcome) {
        const gs = this.gameState;
        const { patch } = outcome;
        const stored = { savings: gs.bank?.savings, loan: gs.bank?.loan };
        if ('money' in patch) gs.money = patch.money;
        if ('reputation' in patch) gs.reputation = patch.reputation;
        for (const key of BANK_FIELDS) {
            if (key in patch) gs.bank[key] = patch[key];
        }
        for (const t of outcome.transactions) {
            // A balance the operation hadn't written yet is the stored value as-is
            const savingsBalance = 'savingsBalance' in t ? t.savingsBalance : stored.savings;
            const loanBalance = 'loanBalance' in t ? t.loanBalance : stored.loan;
            this.recordTransaction({
                type: t.type,
                amount: t.amount,
                balance: t.isLoan ? loanBalance : savingsBalance,
                savingsBalance,
                loanBalance
            });
        }
        return outcome;
    }

    failure(outcome) {
        if (outcome.error === 'limit_exceeded') {
            return { success: false, message: `Loan limit exceeded (you can borrow up to $${outcome.available.toLocaleString()} more)` };
        }
        return { success: false, message: ERROR_MESSAGES[outcome.error] };
    }

    /**
     * Deposit money into savings
     */
    deposit(amount) {
        const o = this.apply(core.bankDeposit(this.snapshot(), asAmount(amount)));
        if (o.error) return this.failure(o);
        return { success: true, message: `Deposited $${amount}`, newBalance: this.gameState.bank.savings };
    }

    /**
     * Withdraw money from savings
     */
    withdraw(amount) {
        const o = this.apply(core.bankWithdraw(this.snapshot(), asAmount(amount)));
        if (o.error) return this.failure(o);
        return { success: true, message: `Withdrew $${amount}`, newBalance: this.gameState.bank.savings };
    }

    /**
     * Take out a loan
     */
    takeLoan(amount) {
        const o = this.apply(core.bankTakeLoan(this.snapshot(), asAmount(amount)));
        if (o.error) return this.failure(o);
        return { success: true, message: `Loan taken: $${amount}` };
    }

    /**
     * Repay loan
     */
    repayLoan(amount) {
        const o = this.apply(core.bankRepayLoan(this.snapshot(), asAmount(amount)));
        if (o.error) return this.failure(o);
        const message = o.paidOff ? `Loan paid off! ($${o.payment})` : `Repaid $${o.payment} of loan`;
        return { success: true, message, creditScore: this.gameState.bank.creditScore };
    }

    /**
     * Calculate weekly interest
     */
    processWeeklyInterest() {
        const o = this.apply(core.bankProcessWeeklyInterest(this.snapshot()));
        const results = { savingsInterest: o.savingsInterest, loanInterest: o.loanInterest };
        if (!this.gameState.bank) return results;
        if (o.missedWeeks !== undefined) results.missedWeeks = o.missedWeeks;
        if (o.defaulted) results.defaulted = true;
        results.overLimit = o.overLimit;
        return results;
    }

    /**
     * Calculate max loan based on reputation and credit score
     */
    calculateMaxLoan() {
        return core.bankMaxLoan(this.snapshot());
    }

    /**
     * How much more the player can borrow right now (limit minus current debt)
     */
    getAvailableCredit() {
        return core.bankAvailableCredit(this.snapshot());
    }

    /**
     * Change the credit score, clamped to 300-850 (#243, #1690)
     */
    adjustCreditScore(delta) {
        const bank = this.gameState.bank;
        if (!bank) return 0;
        bank.creditScore = core.bankAdjustCreditScore(this.snapshot(), Number(delta));
        return bank.creditScore;
    }

    /** Log a transaction with the current balances */
    logTransaction(type, amount) {
        const bank = this.gameState.bank;
        if (!bank) return;
        this.recordTransaction({
            type,
            amount,
            balance: type.startsWith('Loan') ? bank.loan : bank.savings,
            savingsBalance: bank.savings,
            loanBalance: bank.loan
        });
    }

    /** Add a dated entry to the history (newest first, at most 20) */
    recordTransaction({ type, amount, balance, savingsBalance, loanBalance }) {
        const bank = this.gameState.bank;
        if (!bank.transactionHistory) bank.transactionHistory = [];
        bank.transactionHistory.unshift({
            date: new Date().toISOString(),
            day: this.gameState.timeManager?.totalDays || null,
            type,
            amount,
            balance,
            savingsBalance,
            loanBalance
        });
        if (bank.transactionHistory.length > 20) bank.transactionHistory.splice(20);
    }
}

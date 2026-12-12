/**
 * CrimeSystem.js
 * Manages illegal activities, heat, and consequences. The rules (risk and
 * rolls, heat, investigations, arrests, payouts) run in Rust
 * (crates/ds-core/src/crime.rs); this class keeps the side effects on other
 * systems (stock market, money, ethics) and the messages, in the original order.
 */
import {
    crimeSpec, crimeConstants, crimeSituationalRisk, crimeRisk, crimeRollFails, crimeTriggerInvestigation,
    crimeRecordArrest, crimeAddHeat, crimeHeatEvents, crimeDecayHeat, crimeProcessDay, crimeAfter, crimeRatholeHide,
    crimePaperGain
} from '../wasm/core.js';

const [FABRICATE_MONEY, FABRICATE_REPUTATION, RATHOLE_SAVING] = crimeConstants();

// Math.random is read at call time, so tests that mock it still drive the rolls
const random = () => Math.random();

export class CrimeSystem {
    constructor(gameState) {
        this.gameState = gameState;

        // Heat Meter (0-100) - Risk of getting caught
        this.heat = 0;

        // Criminal History
        this.crimesCommitted = 0;
        this.jailTimeServed = 0; // total days spent in jail across the playthrough
        this.isUnderInvestigation = false;
        this.investigationDays = 0; // days the current investigation has been open
    }

    /** The state the Rust rules read: heat, record, investigation */
    stateArgs() {
        return [Number(this.heat), Number(this.crimesCommitted), Boolean(this.isUnderInvestigation), Number(this.investigationDays)];
    }

    /** Write back only the fields a rule changed */
    applyPatch(p) {
        if (p.heat !== null) this.heat = p.heat;
        if (p.crimesCommitted !== null) this.crimesCommitted = p.crimesCommitted;
        if (p.isUnderInvestigation !== null) this.isUnderInvestigation = p.isUnderInvestigation;
        if (p.investigationDays !== null) this.investigationDays = p.investigationDays;
        return p;
    }

    /**
     * Extra risk from the player's situation: a criminal record and an open
     * investigation both make the authorities more attentive.
     */
    getSituationalRisk() {
        return crimeSituationalRisk(Number(this.crimesCommitted), Boolean(this.isUnderInvestigation));
    }

    /**
     * Commit a crime
     * @param {string} type - type of crime (pump_dump, insider_trading, rathole, fabricate_data)
     * @param {object} params - parameters for the crime (e.g. stockId, amount)
     * @returns {object} result - success, message, profit, heatGained
     */
    commitCrime(type, params) {
        // Success chance depends on Focus, Luck, and Heat
        const stats = this.gameState.characterStats;
        const luck = stats?.getStat?.('luck') || 0;
        const focus = stats?.getStat?.('focus') || 0;

        const spec = crimeSpec(typeof type === 'string' ? type : undefined);
        if (!spec) return { success: false, message: 'Unknown crime.' };
        const [heat, crimes, under] = this.stateArgs();
        const risk = crimeRisk(type, heat, crimes, under);

        let result;
        if (type === 'pump_dump') result = this.executePumpAndDump(params, risk, luck, focus); // hype a stock
        else if (type === 'insider_trading') result = this.executeInsiderTrading(params, risk, luck, focus);
        else if (type === 'rathole') result = this.executeRathole(params, risk, luck, focus); // hide money
        else result = this.executeFabricateData(params, risk, luck, focus); // falsify research

        if (result.success) stats?.modifyEthics?.(spec[3]);
        // A failed attempt draws more attention than a clean one: being
        // investigated adds the crime's full heat, getting caught doubles it.
        // The arrest itself (jail screen, fine) is applied once by the caller
        // (StockMarketHelpers.handleCrime). Here we only record it.
        const outcome = result.success ? 'success' : result.invalid ? 'invalid' : result.caught ? 'caught' : 'failed';
        const p = this.applyPatch(crimeAfter(type, outcome, ...this.stateArgs(), random));
        if (p.heatGained !== null) result.heatGained = p.heatGained;
        return result;
    }

    /** One roll against the crime's effective risk (luck and focus lower it) */
    rollFails(type, risk, luck, focus) {
        return crimeRollFails(type, Number(risk), Number(luck), Number(focus), random);
    }

    executePumpAndDump(stockId, risk, luck, focus) {
        if (this.rollFails('pump_dump', risk, luck, focus)) {
            // Failed - Investigation started
            this.triggerInvestigation();
            return { success: false, message: 'The SEC noticed suspicious activity. Investigation started!' };
        }
        // The action boosts the stock immediately, so the player can sell high
        const profit = this.manipulateAndMeasure(stockId, 'pump', 1.5); // 50% boost
        return { success: true, message: 'You successfully hyped the stock! Price is surging!', profit };
    }

    executeInsiderTrading(stockId, risk, luck, focus) {
        if (this.rollFails('insider_trading', risk, luck, focus)) {
            this.triggerInvestigation();
            return { success: false, message: 'Your source got spooked. The feds are sniffing around.' };
        }
        // The stock WILL go up next turn significantly
        const profit = this.manipulateAndMeasure(stockId, 'insider_pump', 1.3);
        return { success: true, message: 'Insider info acquired. The stock is guaranteed to jump.', profit };
    }

    /**
     * Manipulate a stock and return the paper gain on the shares the player
     * holds, so the "Profit" toast has something to show (#904)
     */
    manipulateAndMeasure(stockId, type, magnitude) {
        const market = this.gameState.stockMarket;
        if (!market) return 0;
        const stock = market.getStock?.(stockId);
        const before = stock ? stock.price : 0;
        market.manipulateStock(stockId, type, magnitude);
        const owned = market.portfolio?.getQuantity?.(stockId) || 0;
        if (!stock || !owned) return 0;
        return crimePaperGain(Number(before), Number(stock.price), Number(owned));
    }

    executeRathole(amount, risk, luck, focus) {
        // Tax evasion: hide money and save a share of it
        const hide = crimeRatholeHide(Number(amount), Number(this.gameState.money));
        if (hide.error === 'amount') return { success: false, message: 'Invalid amount.', invalid: true };
        if (hide.error === 'funds') return { success: false, message: 'Insufficient funds to hide.', invalid: true };

        // Deduct the hidden amount up front so we never manufacture money
        this.gameState.money = hide.value;

        if (this.rollFails('rathole', risk, luck, focus)) {
            this.triggerInvestigation();
            return { success: false, message: `The IRS flagged your transaction. $${amount} seized.` };
        }

        const profit = amount * RATHOLE_SAVING; // Saved 20% taxes basically
        this.gameState.money += profit;

        return { success: true, message: `Hidden $${amount}. Saved $${profit} in taxes.`, profit: profit };
    }

    executeFabricateData(client, risk, luck, focus) {
        if (this.rollFails('fabricate_data', risk, luck, focus)) {
            return { success: false, message: 'Fraud detected! You are going to jail!', caught: true };
        }

        // Huge reputation boost (fake) and money
        this.gameState.money += FABRICATE_MONEY;
        this.gameState.reputation += FABRICATE_REPUTATION;

        return { success: true, message: 'Client loved the (fake) results! Huge bonus.', profit: FABRICATE_MONEY };
    }

    addHeat(amount) {
        this.applyPatch(crimeAddHeat(...this.stateArgs(), Number(amount), random));
    }

    decayHeat() {
        // Heat goes down slowly over time
        this.heat = crimeDecayHeat(Number(this.heat));
    }

    /**
     * Daily tick: heat cools off and any open investigation progresses.
     * An investigation either escalates to an arrest (heat still high after
     * 3 days) or is dropped after 7 days without enough evidence.
     * @returns {{arrested?: boolean, cleared?: boolean, reason?: string}}
     */
    processDay() {
        const p = this.applyPatch(crimeProcessDay(...this.stateArgs()));
        if (p.event === 'arrested') {
            return { arrested: true, reason: 'The investigation found enough evidence to arrest you.' };
        }
        if (p.event === 'cleared') return { cleared: true };
        return {};
    }

    processHeatEvents() {
        // High heat: risk of audit/arrest
        this.applyPatch(crimeHeatEvents(...this.stateArgs(), random));
    }

    triggerInvestigation() {
        this.applyPatch(crimeTriggerInvestigation(...this.stateArgs()));
    }

    /**
     * Record an arrest: the open investigation (if any) is closed by it.
     */
    recordArrest() {
        this.applyPatch(crimeRecordArrest(...this.stateArgs()));
    }

    /**
     * Record one day served in jail.
     */
    serveJailDay() {
        this.jailTimeServed++;
    }

    handleArrest(reason = 'Illegal activity') {
        // Go to jail - delegate to the real arrest handler in the main game
        this.recordArrest();
        this.gameState.mainGame?.handleArrest(reason);
    }

    toJSON() {
        return {
            heat: this.heat,
            crimesCommitted: this.crimesCommitted,
            jailTimeServed: this.jailTimeServed,
            isUnderInvestigation: this.isUnderInvestigation,
            investigationDays: this.investigationDays
        };
    }

    fromJSON(data) {
        if (!data) return;
        this.heat = data.heat || 0;
        this.crimesCommitted = data.crimesCommitted || 0;
        this.jailTimeServed = data.jailTimeServed || 0;
        this.isUnderInvestigation = !!data.isUnderInvestigation;
        this.investigationDays = data.investigationDays || 0;
    }
}

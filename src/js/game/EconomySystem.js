/**
 * EconomySystem - Handles scoring, rewards, and progression
 *
 * The grading, pay, tax and cost rules are Rust
 * (crates/ds-core/src/economy_system.rs). This class reads the loosely-typed
 * task / chart / game-state objects into the facts those rules take, supplies
 * Math.random and Date.now, writes results to the game state, formats text
 * and fires the promotion event.
 */

import { VEHICLES } from './WorldMap.js';
import { RANKS } from '../data/ranks.js';
import * as core from '../wasm/core.js';

/**
 * Shop-perk "Data Insight": the hint shown next to the task requirements.
 * Returns null when the perk isn't owned or the task has no optimal type.
 */
export function insightHint(gameState, task) {
    if (!(gameState?.unlockedPerks || []).includes('insight')) return null;
    const best = task?.optimalChartTypes?.[0];
    return best ? `Hint: try a ${best} chart` : null;
}

/** The boss-taste facts for a chart: liked, disliked, styled, valuesCreativity, valuesClarity */
function tasteFlags(boss, chartConfig) {
    const prefs = boss?.preferences || {};
    const type = chartConfig?.type;
    const liked = !!type && (prefs.likesChartTypes || []).includes(type);
    const disliked = !!type && (prefs.dislikesChartTypes || []).includes(type);
    const styled = (chartConfig?.palette && chartConfig.palette !== 'corporate') || !!chartConfig?.showDataLabels;
    return [liked, disliked, !!styled, !!prefs.valuesCreativity, !!prefs.valuesClarity];
}

export class EconomySystem {
    // Tuning constants (the Rust rules hold the same values; the parity
    // suite checks they match the original)
    static PERK_TIME_BONUS_SECONDS = 30;   // perk_time_bonus
    static TOP_TIER_DIFFICULTY = 8;        // #264: tasks at/above this use topTierAccuracy
    static PROPORTION_CHARTS = ['pie', 'doughnut', 'polarArea'];
    static TITLE_STOPWORDS = new Set(['analysis', 'model', 'system', 'data', 'with', 'from', 'using', 'based', 'report', 'chart']);
    static PERK_BOSS_FAVOR = 0.9;          // perk_boss_favor: strictness x0.9
    static PERK_MONEY_MULTIPLIER = 1.15;   // perk_bonus_multiplier
    // Pay per star rating, applied to task.potentialReward
    static STAR_MULTIPLIERS = { 1: 0.2, 2: 0.4, 3: 0.7, 4: 1.0, 5: 1.3 };

    /**
     * What a task pays, shown before starting it: the 4-star pay and the
     * 5-star top payout (#965)
     */
    static rewardRangeText(potentialReward) {
        const [base, top] = core.econRewardRange(Number(potentialReward) || 0);
        return `$${base.toLocaleString()} (up to $${top.toLocaleString()} for 5 stars)`;
    }
    static PERK_REP_MULTIPLIER = 1.2;      // perk_rep_boost
    static PERK_DISCOUNT = 0.9;            // perk_bargain_hunter

    constructor(gameState) {
        this.gameState = gameState;
    }

    // Rank perks listed in data/ranks.js (#954)
    static RANK_TIME_BONUS_SECONDS = 15;   // "Time bonus increased"
    static RANK_BOSS_TOLERANCE = 0.95;     // "Boss tolerance increased": strictness x0.95
    static RANK_PREMIUM_CLIENTS = 1.1;     // "Premium clients": +10% task pay

    /** True when the player's rank (or an earlier one) grants this perk (#954) */
    hasRankPerk(perkName) {
        const idx = Number(this.gameState?.rankIndex) || 0;
        return RANKS.slice(0, idx + 1).some(r => (r.perks || []).includes(perkName));
    }

    /** True when a shop perk has been bought (#244, #2010) */
    hasPerk(perkId) {
        return (this.gameState?.unlockedPerks || []).includes(perkId);
    }

    /**
     * Seconds the player has for a task (perks, rank, software speed;
     * #1310, #2011). 0 means the task is untimed.
     */
    getEffectiveTimeLimit(task) {
        const base = Number(task?.timeLimit) || 0;
        if (base <= 0) return 0;
        const speed = Number(this.gameState?.getSoftwareQualityMultiplier?.()?.speedBonus) || 0;
        return core.econEffectiveTimeLimit(base, this.hasPerk('time_bonus'), this.hasRankPerk('Time bonus increased'), speed);
    }

    static BOSS_LIKED_CHART_BONUS = 8;
    static BOSS_DISLIKED_CHART_PENALTY = 12;
    static BOSS_CREATIVE_STYLE_BONUS = 5;

    /**
     * How a boss's preferences (bosses.js) colour the grade (#1854, #2226)
     */
    static bossTaste(boss, chartConfig = {}) {
        return core.econBossTaste(...tasteFlags(boss, chartConfig));
    }

    /**
     * Evaluate a submitted chart and calculate score
     */
    evaluateChart(task, chartConfig) {
        // Score components (0-100 each)
        const appropriateness = this.scoreChartAppropriateness(task, chartConfig);
        const clarity = this.scoreVisualClarity(chartConfig);
        const accuracy = this.scoreDataAccuracy(task, chartConfig);

        // Software multipliers, the boss's tastes and strictness, weights, stars
        const softwareMultipliers = this.gameState.getSoftwareQualityMultiplier();
        const grade = core.econGrade(
            appropriateness, clarity, accuracy,
            Float64Array.of(
                Number(softwareMultipliers.chartAppropriateness),
                Number(softwareMultipliers.visualClarity),
                Number(softwareMultipliers.dataAccuracy)
            ),
            Uint8Array.from(tasteFlags(task?.boss, chartConfig ?? {}), Number),
            Number(task?.boss?.strictness),
            this.hasPerk('boss_favor'),
            this.hasRankPerk('Boss tolerance increased')
        );
        const stars = grade.stars;

        // Calculate rewards
        let moneyEarned = this.calculateMoneyReward(task, stars);
        // "Urgent Deadline" office event: the next chart pays more, once (#2434)
        const eventBonus = Number(this.gameState.officeEventBonus);
        if (eventBonus > 1) {
            moneyEarned = Math.round(moneyEarned * eventBonus);
            this.gameState.officeEventBonus = null;
        }
        const repEarned = this.calculateRepReward(stars);

        // Track stats
        this.gameState.totalRatings++;
        this.gameState.ratingSum += stars;
        if (stars === 5) {
            this.gameState.perfectScores++;
        }

        return {
            chartAppropriateness: grade.chartAppropriateness,
            visualClarity: grade.visualClarity,
            dataAccuracy: grade.dataAccuracy,
            rawScore: grade.rawScore,
            stars,
            moneyEarned,
            repEarned,
            bossPreference: grade.preference,
            chartType: chartConfig?.type,
            softwareMultipliers // Include for display
        };
    }

    /**
     * Score how appropriate the chart type is for the data
     */
    scoreChartAppropriateness(task, chartConfig) {
        const selected = chartConfig.type;
        const optimal = task.optimalChartTypes || [];
        // The task's own list (which TaskSystem defaults) first, like optimal (#1313)
        const acceptable = task.acceptableChartTypes || task.template?.acceptableChartTypes || [];
        const isOptimal = optimal.includes(selected);
        const isAcceptable = !isOptimal && acceptable.includes(selected);
        const dataType = task.template?.dataType || 'default';
        return core.econChartAppropriateness(isOptimal, isAcceptable, String(dataType), String(selected), Math.random);
    }

    /**
     * Chart type appropriateness matrix (data type -> chart type -> score)
     */
    getChartAppropriatenessMatrix() {
        const dataTypes = ['quarterly_sales', 'monthly_revenue', 'product_comparison', 'category_breakdown',
            'trend_analysis', 'customer_demographics', 'performance_metrics', 'default'];
        const charts = ['bar', 'line', 'pie', 'scatter', 'doughnut', 'radar'];
        return Object.fromEntries(dataTypes.map(d =>
            [d, Object.fromEntries(charts.map(c => [c, core.econAppropriatenessMatrix(d, c)]))]));
    }

    /**
     * Score visual clarity of the chart
     */
    scoreVisualClarity(chartConfig) {
        const hasTitle = !!(chartConfig.title && chartConfig.title.trim().length > 0);
        return core.econVisualClarity(
            !!chartConfig.showLegend, !!chartConfig.showGrid, !!chartConfig.showDataLabels, hasTitle, Math.random);
    }

    /**
     * Rubric for top-tier tasks (difficulty >= TOP_TIER_DIFFICULTY), #264:
     * chart type 40, reading aid 20, title 25, legend 15.
     */
    static topTierAccuracy(task, chartConfig) {
        const cfg = chartConfig || {};
        const type = cfg.type || cfg.chartType || '';
        const optimal = Array.isArray(task?.optimalChartTypes) ? task.optimalChartTypes : [];
        const acceptable = Array.isArray(task?.acceptableChartTypes) ? task.acceptableChartTypes : [];
        return core.econTopTierAccuracy(
            typeof type === 'string' ? type : '',
            optimal.includes(type),
            acceptable.includes(type),
            !!cfg.showDataLabels, !!cfg.showGrid, !!cfg.showLegend,
            typeof cfg.title === 'string' ? cfg.title : '',
            String(task?.name || ''),
            String(task?.subdomain || '')
        );
    }

    /** True when the title shares a meaningful word with the task name/subdomain. */
    static titleNamesSubject(title, task) {
        return core.econTitleNamesSubject(String(title || ''), String(task?.name || ''), String(task?.subdomain || ''));
    }

    /**
     * Score data accuracy
     */
    scoreDataAccuracy(task, chartConfig) {
        // Top-tier tasks use a real, deterministic rubric (#264)
        if (Number(task?.difficulty) >= EconomySystem.TOP_TIER_DIFFICULTY) {
            return EconomySystem.topTierAccuracy(task, chartConfig).score;
        }
        // Lower tiers: reward real chart wiring when present (#25)
        const cfg = chartConfig || {};
        const req = task?.requirements || task?.requiredFields || {};
        const wantType = req.chartType || req.type;
        const wantX = req.xField || req.x;
        const wantY = req.yField || req.y;
        return core.econWiringAccuracy(
            !!(cfg.type || cfg.chartType),
            !!(cfg.xField || cfg.xAxis || cfg.x),
            !!(cfg.yField || cfg.yAxis || cfg.y),
            !!(Array.isArray(cfg.datasets) && cfg.datasets.length),
            !!(Array.isArray(cfg.data) && cfg.data.length),
            !!(wantType && (cfg.type === wantType || cfg.chartType === wantType)),
            !!(wantX && (cfg.xField === wantX || cfg.x === wantX)),
            !!(wantY && (cfg.yField === wantY || cfg.y === wantY)),
            Math.random
        );
    }

    /**
     * Convert raw score (0-100) to stars (1-5)
     */
    scoreToStars(rawScore) {
        return core.econScoreToStars(Number(rawScore));
    }

    /**
     * Calculate money reward
     */
    calculateMoneyReward(task, stars) {
        const baseReward = task.potentialReward;
        const timeLimit = this.getEffectiveTimeLimit(task);
        const elapsed = timeLimit && task.startTime ? (Date.now() - task.startTime) / 1000 : undefined;
        // Charisma training raises clientPay, which raises this payout (#1721, #2267)
        const clientPay = Number(this.gameState?.characterStats?.getTotalBonuses?.()?.clientPay);
        return core.econMoneyReward(
            Number(baseReward) || 0,
            Number(stars),
            timeLimit,
            elapsed,
            this.hasRankPerk('Maximum bonuses'),
            this.hasPerk('bonus_multiplier'),
            this.hasRankPerk('Premium clients'),
            clientPay
        );
    }

    /**
     * Calculate reputation reward
     */
    calculateRepReward(stars) {
        return core.econRepReward(Number(stars), this.hasPerk('rep_boost'));
    }

    /**
     * Check if player should be promoted
     */
    checkPromotion() {
        // Climb every rank the reputation already covers, not just one per
        // call (#1312). Called after tasks and once a day, so reputation from
        // contracts, events, etc. promotes too (#856).
        let promoted = false;
        let nextRank = this.gameState.nextRank;
        while (nextRank && this.gameState.reputation >= nextRank.repRequired) {
            this.gameState.rankIndex++;
            promoted = true;
            nextRank = this.gameState.nextRank;
        }

        if (promoted) this.showPromotionNotification(this.gameState.currentRank);
        return promoted;
    }

    /**
     * Show promotion notification
     */
    showPromotionNotification(newRank) {
        // Handled by the main game class through toast/modal
        window.dispatchEvent(new CustomEvent('promotion', {
            detail: { rank: newRank }
        }));
    }

    /**
     * Get item price (can be modified by perks)
     */
    getItemPrice(item) {
        // "Coupon Clipper" perk: 10% off everything else in the shop (#1988, #1309)
        if (item.id !== 'perk_bargain_hunter' && this.hasPerk('bargain_hunter')) {
            return core.econDiscountedPrice(Number(item.price));
        }
        return item.price;
    }

    /**
     * Calculate salary bonus for current rank
     */
    getSalaryMultiplier() {
        return EconomySystem.salaryMultiplierFor(this.gameState.currentRank);
    }

    /**
     * The one place a rank's salary multiplier is derived; TaskSystem's task
     * pay uses this too (#1314). A positive finite multiplier, 1 when unknown.
     */
    static salaryMultiplierFor(rank) {
        return core.econSalaryMultiplierFor(Number(rank?.salaryMultiplier));
    }

    /**
     * Tax on weekly income (progressive brackets: 0% to $192, 10% to $962,
     * 20% to $1,923, 30% above)
     */
    calculateTax(income) {
        return core.econTax(Number(income));
    }

    /**
     * Daily living expenses: food, utilities, transport
     */
    getDailyExpenses() {
        const living = core.econDailyLiving(this.gameState.currentLocation === 'home', Math.random);
        return core.econDailyTotal(living, Number(this.getTransportationCost()));
    }

    /**
     * Daily transportation cost for the current vehicle (catalog upkeep,
     * plus fuel for cars; #1700)
     */
    getTransportationCost() {
        if (!this.gameState.worldMap) return 0;

        const vehicleId = this.gameState.worldMap?.currentVehicle || 'walking';
        if (vehicleId === 'walking') return 0; // Free

        const vehicle = VEHICLES.find(v => v.id === vehicleId);
        if (!vehicle) return 0;
        return core.econTransportationCost(
            Number(vehicle.monthlyUpkeep || 0), !!vehicle.isMonthly, Number(vehicle.travelSpeed), Math.random);
    }

    /**
     * Process daily finances (expenses)
     */
    processDailyFinances() {
        const expenses = this.getDailyExpenses();
        this.gameState.money -= expenses;
        return { expenses };
    }
}

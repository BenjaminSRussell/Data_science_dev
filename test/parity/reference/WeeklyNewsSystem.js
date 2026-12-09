/**
 * Frozen pre-port copy of WeeklyNewsSystem (port item 16 parity reference).
 */
/**
 * WeeklyNewsSystem.js
 * Generates weekly newspapers with evolving world storylines
 * Each week has a main story arc that progresses
 */

import { ethicsBand } from '../../../src/js/data/ethics.js';
import { OFFICE_LOCATIONS } from '../../../src/js/data/locations.js';

const DEFAULT_STORYLINES = {
    techRevolution: 0,
    marketCrash: 0,
    corporateScandal: 0,
    startupBoom: 0,
    aiRegulation: 0
};

export class ReferenceWeeklyNewsSystem {
    constructor(gameState) {
        this.gameState = gameState;
        this.weekNumber = 0;
        this.storylineProgress = { ...DEFAULT_STORYLINES };
        this.weeklyHeadlines = [];
    }

    /**
     * Generate weekly newspaper
     */
    generateWeeklyNews() {
        this.weekNumber = Math.floor((this.gameState.timeManager?.totalDays || 0) / 7) + 1;
        
        const paper = {
            week: this.weekNumber,
            date: this.gameState.timeManager?.getDateString() || 'Week 1',
            headline: this.generateHeadline(),
            mainStory: this.generateMainStory(),
            articles: this.generateArticles(),
            worldChanges: this.generateWorldChanges(),
            marketUpdate: this.generateMarketUpdate(),
            localNews: this.generateLocalNews()
        };

        this.weeklyHeadlines.push(paper);
        if (this.weeklyHeadlines.length > 10) this.weeklyHeadlines.shift();
        this.updateStorylineProgress();
        
        return paper;
    }

    /**
     * Generate main headline based on week and storyline
     */
    generateHeadline() {
        const week = this.weekNumber;
        
        // Week 1-4: Introduction phase
        if (week <= 4) {
            const headlines = [
                "Tech Industry Sees Record Hiring",
                "New Data Science Bootcamp Opens Downtown",
                "Local Startup Raises $5M Series A",
                "University Launches AI Research Center"
            ];
            return headlines[week - 1] || headlines[0];
        }
        
        // Week 5-8: Growth phase
        if (week <= 8) {
            const headlines = [
                "Major Tech Company Announces Expansion",
                "Data Privacy Regulations Take Effect",
                "AI Tools Become Standard in Business",
                "Freelance Market Grows 30% This Quarter"
            ];
            return headlines[(week - 5) % 4];
        }
        
        // Week 9-12: Conflict phase
        if (week <= 12) {
            const headlines = [
                "Market Volatility Hits Tech Stocks",
                "Corporate Layoffs Sweep Industry",
                "New Regulations Challenge Data Practices",
                "Competition Intensifies in Analytics Market"
            ];
            return headlines[(week - 9) % 4];
        }
        
        // Week 13+: Advanced phase
        const advancedHeadlines = [
            "AI Revolution Transforms Data Industry",
            "Major Acquisition Shakes Up Market",
            "New Technology Disrupts Traditional Methods",
            "Industry Leaders Face Regulatory Scrutiny"
        ];
        return advancedHeadlines[(week - 13) % 4];
    }

    /**
     * Generate main story with evolving narrative
     * Now references player's specific choices
     */
    generateMainStory() {
        const week = this.weekNumber;
        const ethics = this.gameState.characterStats?.ethics || 0;
        const storylineManager = this.gameState.storylineManager;
        
        // Get player's recent decisions
        const recentDecisions = this.getRecentDecisions(storylineManager);
        
        // Story changes based on player's ethical choices AND specific decisions
        // Same cutoffs as the storyline arc (#1190)
        const band = ethicsBand(ethics);
        if (band === 'dark') {
            return this.generateCriminalStory(week, recentDecisions);
        } else if (band === 'righteous') {
            return this.generateEthicalStory(week, recentDecisions);
        } else {
            return this.generateNeutralStory(week, recentDecisions);
        }
    }

    /**
     * Get recent major decisions
     */
    getRecentDecisions(storylineManager) {
        if (!storylineManager || !storylineManager.majorDecisions) return [];
        
        const decisions = storylineManager.majorDecisions || [];
        const timeManager = this.gameState.timeManager;
        const currentWeek = timeManager ? Math.floor((timeManager.totalDays || 0) / 7) : 0;
        
        // Get decisions from last 2 weeks
        return decisions.filter(d => {
            const decisionWeek = d.week || 0;
            return currentWeek - decisionWeek <= 2;
        });
    }

    generateCriminalStory(week, recentDecisions) {
        // Reference specific player decisions
        if (recentDecisions.length > 0) {
            const lastDecision = recentDecisions[recentDecisions.length - 1];
            // majorDecisions are already-made decisions, which getDecision()
            // (available decisions only) never returns, so match the id (#1418)
            const decisionId = lastDecision.decisionId;
            
            if (decisionId) {
                if (lastDecision.choice === 'accept' && decisionId === 'criminal_opportunity') {
                    return "Reports surface of illegal data trading operations. Authorities are investigating...";
                }
                if (lastDecision.choice === 'stay_quiet' && decisionId === 'whistleblower') {
                    return "A major data scandal remains hidden. Those who know stay silent...";
                }
            }
        }
        
        const stories = [
            "Underground data markets see increased activity as regulations tighten...",
            "Whistleblower reports emerge about data manipulation schemes...",
            "Authorities investigate suspicious trading patterns...",
            "Dark web data brokers face increased scrutiny..."
        ];
        return stories[(week - 1) % stories.length];
    }

    generateEthicalStory(week, recentDecisions) {
        // Reference specific player decisions
        if (recentDecisions.length > 0) {
            const lastDecision = recentDecisions[recentDecisions.length - 1];
            // majorDecisions are already-made decisions, which getDecision()
            // (available decisions only) never returns, so match the id (#1418)
            const decisionId = lastDecision.decisionId;
            
            if (decisionId) {
                if (lastDecision.choice === 'expose' && decisionId === 'whistleblower') {
                    return "A brave data scientist exposed unethical practices, sparking industry-wide reform...";
                }
                if (lastDecision.choice === 'reject' && decisionId === 'first_job_offer') {
                    return "Professionals who stand by their ethics are gaining recognition in the industry...";
                }
            }
        }
        
        const stories = [
            "Ethical data practices gain recognition in the industry...",
            "Transparency initiatives show positive results...",
            "Community celebrates responsible data science leaders...",
            "New standards promote ethical AI development..."
        ];
        return stories[(week - 1) % stories.length];
    }

    generateNeutralStory(week, recentDecisions) {
        // Reference specific player decisions
        if (recentDecisions.length > 0) {
            const lastDecision = recentDecisions[recentDecisions.length - 1];
            // majorDecisions are already-made decisions, which getDecision()
            // (available decisions only) never returns, so match the id (#1418)
            const decisionId = lastDecision.decisionId;
            
            if (decisionId) {
                if (lastDecision.choice === 'negotiate' && decisionId === 'first_job_offer') {
                    return "Professionals are finding creative ways to balance ethics and opportunity...";
                }
                if (lastDecision.choice === 'internal_report' && decisionId === 'whistleblower') {
                    return "Companies are handling ethical concerns internally, with mixed results...";
                }
            }
        }
        
        const stories = [
            "The data science industry continues to evolve rapidly...",
            "New tools and technologies reshape the landscape...",
            "Professionals adapt to changing market demands...",
            "Innovation drives growth across all sectors..."
        ];
        return stories[(week - 1) % stories.length];
    }

    /**
     * Generate supporting articles
     */
    generateArticles() {
        const articles = [];
        const count = 3 + Math.floor(Math.random() * 2);
        
        for (let i = 0; i < count; i++) {
            articles.push({
                title: this.generateArticleTitle(),
                content: this.generateArticleContent(),
                category: ['tech', 'business', 'local', 'economy'][Math.floor(Math.random() * 4)]
            });
        }
        
        return articles;
    }

    generateArticleTitle() {
        const titles = [
            "Local Tech Meetup Draws Record Crowd",
            "New Coffee Shop Opens Near Tech Hub",
            "City Council Considers Tech Tax",
            "University Expands Data Science Program",
            "Freelancers Form New Association",
            "Startup Incubator Announces Cohort",
            "Tech Company Relocates Headquarters",
            "Data Science Conference Coming to Town"
        ];
        return titles[Math.floor(Math.random() * titles.length)];
    }

    generateArticleContent() {
        return "Industry experts discuss the latest trends and developments in data science...";
    }

    /**
     * Generate world changes that affect gameplay
     */
    generateWorldChanges() {
        const changes = [];
        const week = this.weekNumber;
        
        // Every 4 weeks, something significant happens
        if (week % 4 === 0) {
            changes.push({
                type: 'new_location',
                location: this.generateNewLocation(week)
            });
        }
        
        // Market changes
        if (week % 2 === 0) {
            changes.push({
                type: 'market_shift',
                effect: Math.random() > 0.5 ? 'boom' : 'bust',
                magnitude: 0.1 + Math.random() * 0.2
            });
        }
        
        return changes;
    }

    generateNewLocation(week) {
        // Real office locations the player can move into (rank-gated by
        // OfficeManager), not invented ids nothing recognises (#1192)
        const locations = OFFICE_LOCATIONS.filter(l => !l.hidden);
        if (locations.length === 0) return null;
        const index = Math.max(0, Math.floor(week / 4) - 1) % locations.length;
        const loc = locations[index];
        return { id: loc.id, name: loc.name, type: 'office', rankRequired: loc.rankRequired ?? 0 };
    }

    /**
     * Generate market update
     */
    generateMarketUpdate() {
        // Report what the real stock market did over the past week (#1194)
        const stocks = (this.gameState?.stockMarket?.stocks || []).filter(s => Number(s?.price) > 0);
        if (stocks.length === 0) {
            return { trend: 'flat', volatility: 0, topPerformer: null, worstPerformer: null };
        }
        const weekChange = (s) => {
            const history = Array.isArray(s.history) && s.history.length ? s.history : [s.price];
            const base = Number(history[Math.max(0, history.length - 8)]) || s.price;
            return base > 0 ? (s.price - base) / base : 0;
        };
        const ranked = stocks.map(s => ({ s, change: weekChange(s) })).sort((a, b) => b.change - a.change);
        const avg = ranked.reduce((sum, r) => sum + r.change, 0) / ranked.length;
        const label = (r) => r.s.name || r.s.ticker || r.s.id;
        return {
            trend: avg > 0 ? 'up' : avg < 0 ? 'down' : 'flat',
            weeklyChange: avg,
            volatility: stocks.reduce((sum, s) => sum + (Number(s.volatility) || 0), 0) / stocks.length,
            topPerformer: label(ranked[0]),
            worstPerformer: label(ranked[ranked.length - 1])
        };
    }

    /**
     * Generate local news
     */
    generateLocalNews() {
        return [
            "New networking event scheduled for this weekend",
            "Local businesses report increased demand for data services",
            "City announces new tech-friendly policies"
        ];
    }

    /**
     * Update storyline progress
     */
    updateStorylineProgress() {
        const week = this.weekNumber;
        
        // Progress different storylines based on week
        if (week % 3 === 0) {
            this.storylineProgress.techRevolution += 1;
        }
        if (week % 5 === 0) {
            this.storylineProgress.marketCrash += 1;
        }
        if (week % 7 === 0) {
            this.storylineProgress.corporateScandal += 1;
        }
        // The other two storylines advance too (#1188)
        if (week % 4 === 0) {
            this.storylineProgress.startupBoom += 1;
        }
        if (week % 6 === 0) {
            this.storylineProgress.aiRegulation += 1;
        }
    }

    /**
     * Get current storyline state
     */
    getStorylineState() {
        return {
            week: this.weekNumber,
            progress: { ...this.storylineProgress }
        };
    }

    toJSON() {
        return {
            weekNumber: this.weekNumber,
            storylineProgress: this.storylineProgress,
            weeklyHeadlines: this.weeklyHeadlines.slice(-10) // Keep last 10 weeks
        };
    }

    fromJSON(data) {
        if (!data) return;
        this.weekNumber = Number(data.weekNumber) || 0;
        // Merge over the defaults so missing/garbage entries can't become NaN (#1188)
        const saved = data.storylineProgress || {};
        this.storylineProgress = { ...DEFAULT_STORYLINES };
        for (const key of Object.keys(DEFAULT_STORYLINES)) {
            const v = Number(saved[key]);
            if (Number.isFinite(v)) this.storylineProgress[key] = v;
        }
        this.weeklyHeadlines = Array.isArray(data.weeklyHeadlines) ? data.weeklyHeadlines.slice(-10) : [];
    }
}






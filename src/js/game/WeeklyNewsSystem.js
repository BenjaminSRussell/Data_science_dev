/**
 * WeeklyNewsSystem.js
 * Generates weekly newspapers with evolving world storylines
 * Each week has a main story arc that progresses
 *
 * The week, headline and story picks, decision rewrites, world-change cadence, office
 * pick, market-update maths and storyline advances come from Rust/WASM
 * (crates/ds-core/src/weekly_news.rs); this file keeps the texts, the random draws and
 * the stock sort.
 */

import { ethicsBand } from '../data/ethics.js';
import { OFFICE_LOCATIONS } from '../data/locations.js';
import {
    newsWeekIndex, newsWeekNumber, newsHeadlineSlot, newsStoryIndex, newsDecisionRecent,
    newsDecisionStory, newsWorldChanges, newsMarketShiftBooms, newsMarketShiftMagnitude,
    newsNewLocationIndex, newsWeekChange, newsMean, newsTrend, newsStorylineSteps,
} from '../wasm/core.js';

// Four phases of four, in week order (newsHeadlineSlot indexes this).
const HEADLINES = [
    "Tech Industry Sees Record Hiring",
    "New Data Science Bootcamp Opens Downtown",
    "Local Startup Raises $5M Series A",
    "University Launches AI Research Center",
    "Major Tech Company Announces Expansion",
    "Data Privacy Regulations Take Effect",
    "AI Tools Become Standard in Business",
    "Freelance Market Grows 30% This Quarter",
    "Market Volatility Hits Tech Stocks",
    "Corporate Layoffs Sweep Industry",
    "New Regulations Challenge Data Practices",
    "Competition Intensifies in Analytics Market",
    "AI Revolution Transforms Data Industry",
    "Major Acquisition Shakes Up Market",
    "New Technology Disrupts Traditional Methods",
    "Industry Leaders Face Regulatory Scrutiny"
];

// The two stories each band's last recent decision can rewrite to (newsDecisionStory).
const DECISION_STORIES = {
    dark: [
        "Reports surface of illegal data trading operations. Authorities are investigating...",
        "A major data scandal remains hidden. Those who know stay silent..."
    ],
    righteous: [
        "A brave data scientist exposed unethical practices, sparking industry-wide reform...",
        "Professionals who stand by their ethics are gaining recognition in the industry..."
    ],
    neutral: [
        "Professionals are finding creative ways to balance ethics and opportunity...",
        "Companies are handling ethical concerns internally, with mixed results..."
    ]
};

const STORYLINE_KEYS = ['techRevolution', 'marketCrash', 'corporateScandal', 'startupBoom', 'aiRegulation'];

/** The story a band's last recent decision rewrites to, or null. */
function decisionStory(band, recentDecisions) {
    if (recentDecisions.length === 0) return null;
    const lastDecision = recentDecisions[recentDecisions.length - 1];
    // majorDecisions are already-made decisions, which getDecision()
    // (available decisions only) never returns, so match the id (#1418)
    const decisionId = lastDecision.decisionId;
    if (!decisionId || typeof decisionId !== 'string' || typeof lastDecision.choice !== 'string') return null;
    const k = newsDecisionStory(band, lastDecision.choice, decisionId);
    return k < 0 ? null : DECISION_STORIES[band][k];
}

const DEFAULT_STORYLINES = {
    techRevolution: 0,
    marketCrash: 0,
    corporateScandal: 0,
    startupBoom: 0,
    aiRegulation: 0
};

export class WeeklyNewsSystem {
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
        this.weekNumber = newsWeekNumber(Number(this.gameState.timeManager?.totalDays || 0));
        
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
        return HEADLINES[newsHeadlineSlot(this.weekNumber)];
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
        const currentWeek = timeManager ? newsWeekIndex(Number(timeManager.totalDays || 0)) : 0;
        
        // Get decisions from last 2 weeks
        return decisions.filter(d => newsDecisionRecent(currentWeek, Number(d.week || 0)));
    }

    generateCriminalStory(week, recentDecisions) {
        const rewritten = decisionStory('dark', recentDecisions);
        if (rewritten) return rewritten;

        const stories = [
            "Underground data markets see increased activity as regulations tighten...",
            "Whistleblower reports emerge about data manipulation schemes...",
            "Authorities investigate suspicious trading patterns...",
            "Dark web data brokers face increased scrutiny..."
        ];
        return stories[newsStoryIndex(week)];
    }

    generateEthicalStory(week, recentDecisions) {
        const rewritten = decisionStory('righteous', recentDecisions);
        if (rewritten) return rewritten;

        const stories = [
            "Ethical data practices gain recognition in the industry...",
            "Transparency initiatives show positive results...",
            "Community celebrates responsible data science leaders...",
            "New standards promote ethical AI development..."
        ];
        return stories[newsStoryIndex(week)];
    }

    generateNeutralStory(week, recentDecisions) {
        const rewritten = decisionStory('neutral', recentDecisions);
        if (rewritten) return rewritten;

        const stories = [
            "The data science industry continues to evolve rapidly...",
            "New tools and technologies reshape the landscape...",
            "Professionals adapt to changing market demands...",
            "Innovation drives growth across all sectors..."
        ];
        return stories[newsStoryIndex(week)];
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
        
        const due = newsWorldChanges(week);
        // Every 4 weeks, something significant happens
        if (due & 1) {
            changes.push({
                type: 'new_location',
                location: this.generateNewLocation(week)
            });
        }
        
        // Market changes
        if (due & 2) {
            changes.push({
                type: 'market_shift',
                effect: newsMarketShiftBooms(Math.random()) ? 'boom' : 'bust',
                magnitude: newsMarketShiftMagnitude(Math.random())
            });
        }
        
        return changes;
    }

    generateNewLocation(week) {
        // Real office locations the player can move into (rank-gated by
        // OfficeManager), not invented ids nothing recognises (#1192)
        const locations = OFFICE_LOCATIONS.filter(l => !l.hidden);
        if (locations.length === 0) return null;
        const index = newsNewLocationIndex(week, locations.length);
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
            return newsWeekChange(Number(s.price), Number(history[Math.max(0, history.length - 8)]));
        };
        const ranked = stocks.map(s => ({ s, change: weekChange(s) })).sort((a, b) => b.change - a.change);
        const avg = newsMean(ranked.map(r => r.change), false);
        const label = (r) => r.s.name || r.s.ticker || r.s.id;
        return {
            trend: ['down', 'flat', 'up'][newsTrend(avg) + 1],
            weeklyChange: avg,
            volatility: newsMean(stocks.map(s => Number(s.volatility)), true),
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
        // The other two storylines advance too (#1188)
        const steps = newsStorylineSteps(this.weekNumber);
        STORYLINE_KEYS.forEach((key, k) => {
            if (steps[k]) this.storylineProgress[key] += steps[k];
        });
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






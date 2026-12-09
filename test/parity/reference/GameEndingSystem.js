/**
 * Frozen pre-port copy of GameEndingSystem (port item 18 parity reference).
 */
/**
 * ReferenceGameEndingSystem.js
 * Manages all game ending conditions and victory states
 * Checks for multiple ending types and triggers appropriate endings
 */

import { STATS } from '../../../src/js/game/CharacterStats.js';
import { RANKS } from '../../../src/js/data/ranks.js';

export class ReferenceGameEndingSystem {
    // Order matters: specific endings before the generic ones they imply
    static COMPANY_STAFF_TARGET = 5;

    static ENDING_GROUPS = {
        speedrun: 'top_rank',
        early_retirement: 'top_rank',
        ethical_leader: 'top_rank',
        ruthless_climber: 'top_rank',
        final_rank: 'top_rank'
    };

    static CHECK_ORDER = [
        'checkSpeedrun',
        'checkEarlyRetirement',
        'checkEthicsEnding',
        'checkFinalRank',
        'checkMillionaire',
        'checkEndGameMap',
        'checkPerfectScores',
        'checkCompanyOwnership',
        'checkResearchBreakthrough',
        'checkEducationCompletion'
    ];

    constructor(gameState) {
        this.gameState = gameState;
        this.endingTriggered = false;
        this.endingType = null;
        this.endingData = null;
        this.earnedEndings = []; // [{ type, title, day }]
        // High/low-water marks for values that go up and down, so a milestone
        // reached between ending checks still counts (#1134)
        this.marks = { peakMoney: 0, topRankMaxEthics: null, topRankMinEthics: null };
    }

    /**
     * Record the current money/ethics into the high/low-water marks. Called
     * every in-game day and before each ending check (#1134)
     */
    trackMarks() {
        const money = Number(this.gameState?.money) || 0;
        this.marks.peakMoney = Math.max(Number(this.marks.peakMoney) || 0, money);
        if ((this.gameState?.rankIndex ?? 0) >= RANKS.length - 1) {
            const ethics = this.getEthics();
            if (Number.isFinite(ethics)) {
                this.marks.topRankMaxEthics = this.marks.topRankMaxEthics == null ? ethics : Math.max(this.marks.topRankMaxEthics, ethics);
                this.marks.topRankMinEthics = this.marks.topRankMinEthics == null ? ethics : Math.min(this.marks.topRankMinEthics, ethics);
            }
        }
    }

    /**
     * Check all victory conditions
     * Called periodically during gameplay
     */
    checkVictoryConditions() {
        // Most specific endings first, so the generic "Chief Data Officer"
        // can't mask speedrun / early retirement / ethics endings (#1984,
        // #1259). Endings already earned are skipped, so "Continue Playing"
        // can still earn the others (#1136).
        this.trackMarks();
        for (const check of ReferenceGameEndingSystem.CHECK_ORDER) {
            const ending = this[check]?.();
            if (ending && !this.hasEarned(ending.type)) return ending;
        }
        return null;
    }

    /** Endings earned so far, oldest first (#1139) */
    getEarnedEndings() {
        return [...this.earnedEndings];
    }

    /**
     * True when this ending, or another ending from the same family, was
     * already earned. Reaching the top rank earns exactly one of the
     * top-rank endings (the most specific), not all of them week by week.
     */
    hasEarned(type) {
        const group = ReferenceGameEndingSystem.ENDING_GROUPS[type];
        return this.earnedEndings.some(e =>
            e.type === type || (group && ReferenceGameEndingSystem.ENDING_GROUPS[e.type] === group));
    }

    /** Ethics lives on CharacterStats.ethics, not in stats (#1260) */
    getEthics() {
        const cs = this.gameState.characterStats;
        return typeof cs?.ethics === 'number' ? cs.ethics : 0;
    }

    /**
     * Check if player reached final rank
     */
    checkFinalRank() {
        const maxRankIndex = RANKS.length - 1;
        if (this.gameState.rankIndex >= maxRankIndex) {
            return {
                type: 'final_rank',
                title: 'Chief Data Officer',
                message: 'Congratulations! You\'ve reached the pinnacle of your career as Chief Data Officer. The data world is yours!',
                showEnding: true
            };
        }
        return null;
    }

    /**
     * Check if player reached $1 million
     */
    checkMillionaire() {
        // Peak money counts: crossing $1M mid-week and spending it still earns it (#1134)
        if (Math.max(Number(this.gameState.money) || 0, Number(this.marks?.peakMoney) || 0) >= 1000000) {
            return {
                type: 'millionaire',
                title: 'Millionaire',
                message: 'You\'ve amassed a fortune of over $1,000,000! Financial independence achieved!',
                showEnding: true
            };
        }
        return null;
    }

    /**
     * Check if end-game map is unlocked (victory condition)
     */
    checkEndGameMap() {
        if (this.gameState.mapProgressionSystem) {
            const unlockedMaps = this.gameState.mapProgressionSystem.unlockedMaps || [];
            if (unlockedMaps.includes('end_game')) {
                const days = this.gameState.timeManager?.totalDays || 0;
                if (days >= 90) {
                    return {
                        type: 'elite_district',
                        title: 'Elite District Unlocked',
                        message: 'You\'ve unlocked the Elite District and proven yourself among the city\'s elite!',
                        showEnding: true
                    };
                }
            }
        }
        return null;
    }

    /**
     * Check for 100 perfect scores
     */
    checkPerfectScores() {
        if (this.gameState.perfectScores >= 100) {
            return {
                type: 'perfectionist',
                title: 'Perfectionist',
                message: 'You\'ve achieved 100 perfect scores! Your dedication to excellence is unmatched!',
                showEnding: true
            };
        }
        return null;
    }

    /**
     * Check for early retirement (completing game in < 50 days)
     */
    checkEarlyRetirement() {
        const days = this.gameState.timeManager?.totalDays || 0;
        const maxRankIndex = RANKS.length - 1;
        if (days < 50 && this.gameState.rankIndex >= maxRankIndex) {
            return {
                type: 'early_retirement',
                title: 'Early Retirement',
                message: 'You\'ve reached the top in under 50 days! A true prodigy!',
                showEnding: true
            };
        }
        return null;
    }

    /**
     * Check for speedrun ending (< 30 days)
     */
    checkSpeedrun() {
        const days = this.gameState.timeManager?.totalDays || 0;
        const maxRankIndex = RANKS.length - 1;
        if (days < 30 && this.gameState.rankIndex >= maxRankIndex) {
            return {
                type: 'speedrun',
                title: 'Speed Demon',
                message: 'Incredible! You completed your career journey in under 30 days!',
                showEnding: true
            };
        }
        return null;
    }

    /**
     * Check ethics-based endings
     */
    checkEthicsEnding() {
        const ethics = this.getEthics();
        const maxRankIndex = RANKS.length - 1;
        
        if (this.gameState.rankIndex >= maxRankIndex) {
            // Current value first; otherwise the extremes seen while at the top (#1134)
            const high = Math.max(ethics, this.marks?.topRankMaxEthics ?? -Infinity);
            const low = Math.min(ethics, this.marks?.topRankMinEthics ?? Infinity);
            if (ethics >= 80 || (ethics > -50 && high >= 80)) {
                return {
                    type: 'ethical_leader',
                    title: 'Ethical Leader',
                    message: 'You\'ve reached the top while maintaining high ethical standards. A true leader!',
                    showEnding: true
                };
            } else if (low <= -50) {
                return {
                    type: 'ruthless_climber',
                    title: 'Ruthless Climber',
                    message: 'You\'ve reached the top through any means necessary. Power at any cost!',
                    showEnding: true
                };
            }
        }
        return null;
    }

    /**
     * Check for company ownership
     */
    checkCompanyOwnership() {
        // A registered LLC with a real team, from the live hiring flow
        // (InvestmentEcommerceSystem has no company API) (#1986, #854, #2357)
        const legal = this.gameState.legalSystem || this.gameState.mainGame?.legalSystem;
        const staff = Array.isArray(this.gameState.staff) ? this.gameState.staff.length : 0;
        if (legal?.hasLicense?.('llc_registration') && staff >= ReferenceGameEndingSystem.COMPANY_STAFF_TARGET) {
            return {
                type: 'company_owner',
                title: 'Company Owner',
                message: 'You\'ve built and own your own company! Entrepreneurship achieved!',
                showEnding: true
            };
        }
        return null;
    }

    /**
     * Check for research breakthrough
     */
    checkResearchBreakthrough() {
        if (this.gameState.researchPaperSystem) {
            // Unlocked papers flagged isBreakthrough (#1986, #2026, #1322)
            const breakthroughPapers = this.gameState.researchPaperSystem?.getBreakthroughPapers?.() || [];
            if (breakthroughPapers.length >= 3) {
                return {
                    type: 'research_master',
                    title: 'Research Master',
                    message: 'You\'ve published multiple breakthrough research papers! Academic excellence!',
                    showEnding: true
                };
            }
        }
        return null;
    }

    /**
     * Check for education completion
     */
    checkEducationCompletion() {
        if (this.gameState.educationSystem) {
            const completedCourses = this.gameState.educationSystem?.completedCourses || [];
            const degrees = this.gameState.educationSystem?.degrees || {};
            const allDegrees = Object.values(degrees).every(d => d.acquired);
            const totalCourses = Object.keys(this.gameState.educationSystem?.courses || {}).length;
            
            if (completedCourses.length >= totalCourses && allDegrees) {
                return {
                    type: 'education_master',
                    title: 'Education Master',
                    message: 'You\'ve completed all courses and earned all degrees! Academic excellence!',
                    showEnding: true
                };
            }
        }
        return null;
    }

    /**
     * Trigger an ending. Each ending type can be earned once per playthrough.
     */
    triggerEnding(endingData) {
        if (!endingData || this.hasEarned(endingData.type)) return;

        this.endingTriggered = true;
        this.endingType = endingData.type;
        this.endingData = endingData;
        this.earnedEndings.push({
            type: endingData.type,
            title: endingData.title,
            day: this.gameState.timeManager?.totalDays || 0
        });

        // Store ending in game state; stats are computed once and reused by
        // the ending screen (#1138)
        this.gameState.gameEnding = {
            type: endingData.type,
            title: endingData.title,
            message: endingData.message,
            triggeredAt: Date.now(),
            stats: this.getEndingStats()
        };

        // showEnding: false records the ending without opening the screen (#1137)
        if (endingData.showEnding !== false && this.gameState.mainGame) {
            this.gameState.mainGame.showGameEnding(endingData);
        }

        return endingData;
    }

    /**
     * Get comprehensive ending statistics
     */
    getEndingStats() {
        const days = this.gameState.timeManager?.totalDays || 0;
        // Wall-clock time since the save was created includes every hour the tab
        // was closed; cap it with the same activity estimate StatisticsAggregator
        // uses (~12 minutes per task) (#1141)
        const elapsedHours = this.gameState.startTime
            ? Math.max(0, (Date.now() - this.gameState.startTime) / (1000 * 60 * 60))
            : 0;
        const estimatedHours = (this.gameState.tasksCompleted || 0) * 0.2;
        const hours = Math.floor(estimatedHours > 0 ? Math.min(elapsedHours, estimatedHours) : elapsedHours);
        
        return {
            days: days,
            hours: hours,
            money: this.gameState.money,
            reputation: this.gameState.reputation,
            rankIndex: this.gameState.rankIndex,
            rankTitle: RANKS[this.gameState.rankIndex]?.title || 'Unknown',
            tasksCompleted: this.gameState.tasksCompleted || 0,
            perfectScores: this.gameState.perfectScores || 0,
            totalEarned: this.gameState.totalEarned || 0,
            totalSpent: this.gameState.totalSpent || 0,
            averageRating: this.gameState.averageRating || 0,
            contractsCompleted: this.gameState.contractSystem?.completedContracts?.length || 0,
            projectsCompleted: this.gameState.projectSystem?.completedProjects?.length || 0,
            coursesCompleted: this.gameState.educationSystem?.completedCourses?.length || 0,
            relationships: this.getRelationshipStats(),
            ethics: this.getEthics(),
            skills: this.getSkillStats()
        };
    }

    /**
     * Get relationship statistics
     */
    getRelationshipStats() {
        if (!this.gameState.npcManager) return {};
        
        const metNPCs = this.gameState.npcManager.getMetNPCs?.() || [];
        const relationships = {};
        
        metNPCs.forEach(npc => {
            const rel = this.gameState.npcManager.getRelationship?.(npc.id) || 0;
            relationships[npc.id] = rel;
        });
        
        return relationships;
    }

    /**
     * Get skill statistics
     */
    getSkillStats() {
        if (!this.gameState.characterStats) return {};
        
        // The real CharacterStats stat ids (#1140)
        const skills = Object.keys(STATS);
        const stats = {};
        
        skills.forEach(skill => {
            stats[skill] = this.gameState.characterStats.getStat?.(skill) || 0;
        });
        
        return stats;
    }

    /**
     * Reset ending state (for new game)
     */
    reset() {
        this.endingTriggered = false;
        this.endingType = null;
        this.endingData = null;
        this.earnedEndings = [];
        if (this.gameState) {
            this.gameState.gameEnding = null;
        }
    }

    /**
     * Serialize for saving
     */
    toJSON() {
        return {
            endingTriggered: this.endingTriggered,
            endingType: this.endingType,
            endingData: this.endingData,
            earnedEndings: this.earnedEndings,
            marks: this.marks
        };
    }

    /**
     * Load from save
     */
    fromJSON(data) {
        if (!data) return;
        this.endingTriggered = data.endingTriggered || false;
        this.endingType = data.endingType || null;
        this.endingData = data.endingData || null;
        this.earnedEndings = Array.isArray(data.earnedEndings)
            ? data.earnedEndings.filter(e => e && e.type)
            // Old saves only stored the single ending
            : (data.endingType ? [{ type: data.endingType, title: data.endingData?.title || data.endingType, day: 0 }] : []);
        const marks = data.marks || {};
        const num = (v) => (v == null || !Number.isFinite(Number(v)) ? null : Number(v));
        this.marks = {
            peakMoney: num(marks.peakMoney) ?? 0,
            topRankMaxEthics: num(marks.topRankMaxEthics),
            topRankMinEthics: num(marks.topRankMinEthics)
        };
    }
}


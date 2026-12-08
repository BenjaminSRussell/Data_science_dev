/**
 * Character Stats System - RPG-style character progression
 * Stats affect gameplay outcomes and unlock abilities
 * The XP curve, level-up loop, ethics clamp, alignment, derived bonuses and
 * starting-stat clamp run in Rust (crates/ds-core/src/character.rs).
 */
import {
    characterXpForNextLevel, characterAlignment, characterModifyEthics,
    characterAddExperience, characterTotalBonuses, characterStartingStat,
    characterEffectValue, characterThresholdMet, characterTrainingGain
} from '../wasm/core.js';

// Character stat definitions
export const STATS = {
    intelligence: {
        id: 'intelligence',
        name: 'Intelligence',
        icon: '',
        color: '#4ecdc4',
        description: 'Affects chart quality and complex analysis',
        maxLevel: 100,
        effects: {
            chartQuality: 0.5,     // +0.5% per point
            analysisSpeed: 0.3,   // +0.3% per point
            unlockAdvanced: 50    // Unlock advanced features at 50
        }
    },
    charisma: {
        id: 'charisma',
        name: 'Charisma',
        icon: '',
        color: '#a855f7',
        description: 'Better negotiations and relationships',
        maxLevel: 100,
        effects: {
            clientPay: 0.5,        // +0.5% pay per point
            relationshipGain: 1,  // +1% relationship gain
            unlockVC: 60          // Unlock VC path at 60
        }
    },
    stamina: {
        id: 'stamina',
        name: 'Stamina',
        icon: '',
        color: '#ff6b9d',
        description: 'Work more hours without fatigue',
        maxLevel: 100,
        effects: {
            maxEnergy: 1,         // +1 max energy per point
            recoveryRate: 0.2,    // +0.2% recovery
            workHours: 0.05       // +0.05 extra time slots
        }
    },
    focus: {
        id: 'focus',
        name: 'Focus',
        icon: '',
        color: '#ffd93d',
        description: 'Complete tasks faster',
        maxLevel: 100,
        effects: {
            taskSpeed: 0.8,       // +0.8% task speed per point
            errorReduction: 0.3, // -0.3% errors
            multitask: 30         // Unlock multitasking at 30
        }
    },
    luck: {
        id: 'luck',
        name: 'Luck',
        icon: '',
        color: '#6bcb77',
        description: 'Random bonuses and market wins',
        maxLevel: 50, // Luck caps lower
        effects: {
            bonusChance: 1,       // +1% bonus event chance
            marketTiming: 0.5,    // +0.5% better market timing
            rareClients: 0.3      // +0.3% rare client chance
        }
    },
    analytics: {
        id: 'analytics',
        name: 'Analytics',
        icon: '',
        color: '#ff8548',
        description: 'Unlock advanced chart types and tools',
        maxLevel: 100,
        effects: {
            chartTypes: [10, 25, 40, 60, 80], // Unlock levels
            dataInsights: 0.5,    // +0.5% insight quality
            automation: 70        // Unlock automation at 70
        }
    },
    // Design-doc skills live on the same stats object as the RPG stats (#572)
    python_sql: {
        id: 'python_sql',
        name: 'Python/SQL',
        icon: '',
        color: '#3b82f6',
        description: 'Coding speed and accuracy',
        maxLevel: 100,
        effects: {
            codingSpeed: 0.5,     // +0.5% per point
            accuracy: 0.3         // +0.3% per point
        }
    },
    statistics: {
        id: 'statistics',
        name: 'Statistics',
        icon: '',
        color: '#22c55e',
        description: 'Model performance',
        maxLevel: 100,
        effects: {
            modelPerformance: 0.5 // +0.5% per point
        }
    }
};

// These effect keys are "unlock at stat level N" gates, not per-point rates (#1722)
const THRESHOLD_EFFECTS = new Set(['unlockAdvanced', 'unlockVC', 'multitask', 'automation']);

// Training activities that improve stats
export const TRAINING_ACTIVITIES = [
    {
        id: 'study_books',
        name: 'Study Books',
        icon: '',
        location: 'library',
        stats: { intelligence: 2, analytics: 1, python_sql: 2, statistics: 1 },
        cost: 0,
        timeSlots: 2,
        energyCost: 15,
        description: 'Read data science textbooks'
    },
    {
        id: 'online_course',
        name: 'Online Course',
        icon: '',
        location: 'home',
        stats: { intelligence: 3, analytics: 2, python_sql: 2, statistics: 1 },
        cost: 50,
        timeSlots: 2,
        energyCost: 20,
        description: 'Take an online tutorial'
    },
    {
        id: 'gym_workout',
        name: 'Gym Workout',
        icon: '',
        location: 'gym',
        stats: { stamina: 3, focus: 1 },
        cost: 20,
        timeSlots: 1,
        energyCost: 25,
        description: 'Build physical endurance'
    },
    {
        id: 'meditation',
        name: 'Meditation',
        icon: '',
        location: 'home',
        stats: { focus: 3, stamina: 1 },
        cost: 0,
        timeSlots: 1,
        energyCost: -10, // Restores energy!
        description: 'Clear your mind and focus'
    },
    {
        id: 'networking_event',
        name: 'Networking Event',
        icon: '',
        location: 'networking_bar',
        stats: { charisma: 3, luck: 1 },
        cost: 30,
        timeSlots: 2,
        energyCost: 20,
        description: 'Meet industry professionals'
    },
    {
        id: 'presentation_practice',
        name: 'Presentation Practice',
        icon: '',
        location: 'home',
        stats: { charisma: 2, intelligence: 1 },
        cost: 0,
        timeSlots: 1,
        energyCost: 15,
        description: 'Practice your pitch'
    },
    {
        id: 'data_challenges',
        name: 'Data Challenges',
        icon: '',
        location: 'home',
        stats: { analytics: 3, intelligence: 1, statistics: 2, python_sql: 1 },
        cost: 0,
        timeSlots: 2,
        energyCost: 25,
        description: 'Solve Kaggle competitions'
    },
    {
        id: 'coffee_network',
        name: 'Coffee Meetup',
        icon: '',
        location: 'coffee_shop',
        stats: { charisma: 1, luck: 1 },
        cost: 10,
        timeSlots: 1,
        energyCost: 5,
        description: 'Casual networking over coffee'
    },
    {
        id: 'certification_study',
        name: 'Certification Study',
        icon: '',
        location: 'university',
        stats: { analytics: 4, intelligence: 2, statistics: 3, python_sql: 2 },
        cost: 100,
        timeSlots: 3,
        energyCost: 30,
        description: 'Study for professional certification'
    }
];

/**
 * CharacterStats class - manages player stats and training
 */
export class CharacterStats {
    constructor() {
        // Core stats (0-100)
        this.stats = {
            intelligence: 10,
            charisma: 10,
            stamina: 10, // Trainable like the others; was 100, i.e. already maxed (#992)
            focus: 10,
            luck: 10,
            analytics: 10,
            python_sql: 10,
            statistics: 10
        };

        // Moral Alignment (-100 to 100)
        // -100: Pure Evil (Wolf of Wall Street)
        // 0: Neutral
        // +100: Saint
        this.ethics = 0; // Neutral start (-100 Evil … +100 Saint); was 50 which forced ethical news (#2639)
        this.visualStage = 'level_1'; // level_1, level_2_{good,neutral,evil}, level_3_{good,neutral,evil}

        // The parallel `skills` table and the unused character `level` counter
        // were never read (#994, #1719). Stat levels live on this.stats.

        // Experience points for each stat
        this.xp = {
            intelligence: 0,
            charisma: 0,
            stamina: 0,
            focus: 0,
            luck: 0,
            analytics: 0,
            python_sql: 0,
            statistics: 0
        };

        // XP needed per level (increases each level)
        this.xpPerLevel = 100;

        // Visual State
        this.visuals = {
            hair: 'messy', // messy, neat, slicked
            clothes: 'hoodie', // hoodie, cheap_suit, expensive_suit
            accessory: 'none', // none, glasses, sunglasses, watch
            bodyType: 'average', // average, fit, overweight
            age: 22
        };
    }

    /**
     * Check for character evolution based on stats
     * Now reads from VisualProgressionSystem to maintain synchronization
     * @param {number} netWorth - Current player money/net worth (deprecated, kept for backward compatibility)
     * @param {VisualProgressionSystem} visualProgressionSystem - The canonical visual tier system
     */
    /**
     * Moral alignment for visuals. Ethics runs -100..100 and starts at 0
     * (#2639), so the middle band is neutral rather than "evil". The +/-30
     * band matches StorylineManager, NarrativeClaritySystem and the act
     * transition screen.
     * @returns {'good'|'neutral'|'evil'}
     */
    getAlignment() {
        return characterAlignment(Number(this.ethics));
    }

    checkEvolution(netWorth, visualProgressionSystem) {
        let newStage = this.visualStage;

        // If visualProgressionSystem is provided, map its tier to our stage
        // This ensures both systems stay synchronized instead of maintaining parallel thresholds
        if (visualProgressionSystem) {
            const currentTier = visualProgressionSystem.currentTier;

            // Map tier to appropriate stage based on ethics alignment
            if (currentTier === 'basic') {
                newStage = 'level_1';
            } else if (currentTier === 'mid') {
                newStage = `level_2_${this.getAlignment()}`;
            } else if (currentTier === 'premium') {
                newStage = `level_3_${this.getAlignment()}`;
            }
        } else {
            // Fallback to old threshold logic if visualProgressionSystem not provided
            // This maintains backward compatibility for tests or other code paths

            // Level 2 Threshold: $5,000
            if (netWorth >= 5000 && this.visualStage === 'level_1') {
                newStage = `level_2_${this.getAlignment()}`;
            }

            // Level 3 Threshold: $50,000
            else if (netWorth >= 50000 && this.visualStage.startsWith('level_2')) {
                newStage = `level_3_${this.getAlignment()}`;
            }
        }

        if (newStage !== this.visualStage) {
            this.visualStage = newStage;
            return { evolved: true, stage: newStage };
        }
        return { evolved: false };
    }

    modifyEthics(amount) {
        amount = Number(amount);
        if (!Number.isFinite(amount)) return;
        this.ethics = characterModifyEthics(Number(this.ethics), amount);
        // Update visuals based on ethics?
        if (this.ethics < -50) this.visuals.clothes = 'expensive_suit'; // Evil rich
    }

    updateVisuals(money) {
        // Simple logic for now
        if (money > 100000) this.visuals.clothes = 'cheap_suit';
        if (money > 1000000) this.visuals.clothes = 'expensive_suit';

        // Age progression could be here too
    }

    /**
     * Get stat value
     */
    getStat(statId) {
        return this.stats[statId] || 0;
    }

    /**
     * Get stat details with effects
     */
    getStatDetails(statId) {
        const stat = STATS[statId];
        const value = this.stats[statId];
        const xp = this.xp[statId] || 0;
        const xpNeeded = this.getXPForNextLevel(statId);

        return {
            ...stat,
            value,
            xp,
            xpNeeded,
            progress: (xp / xpNeeded) * 100,
            effects: this.calculateEffects(statId, value)
        };
    }

    /**
     * Calculate XP needed for next level
     */
    getXPForNextLevel(statId) {
        return characterXpForNextLevel(this.xpPerLevel, this.stats[statId]);
    }

    /**
     * Add experience to a stat
     */
    addExperience(statId, amount) {
        // Own stat ids only: an inherited name such as "hasOwnProperty" used to pass this guard and corrupt xp (declared deviation)
        if (!Object.prototype.hasOwnProperty.call(STATS, statId)) return { leveled: false };
        // Negative/NaN XP would drain or poison the pool
        amount = Number(amount);
        if (!Number.isFinite(amount) || amount <= 0) {
            return { leveled: false, levelsGained: 0, newLevel: this.stats[statId] };
        }

        // Rust: xp (|| 0) + amount, then level ups up to maxLevel
        const r = characterAddExperience(
            Number(this.xp[statId]), Number(this.stats[statId]), STATS[statId].maxLevel,
            Number(this.xpPerLevel), amount
        );
        this.xp[statId] = r.xp;
        // Only a level-up writes the level (matches the original's `stats[id]++`)
        if (r.levelsGained > 0) this.stats[statId] = r.level;
        return { leveled: r.leveled, levelsGained: r.levelsGained, newLevel: this.stats[statId] };
    }

    /**
     * Calculate effect values for a stat at given level.
     * Per-point rates scale with level. Unlock keys stay the threshold
     * itself (unlock at N), not N * level (#1722).
     */
    calculateEffects(statId, level) {
        const stat = STATS[statId];
        if (!stat) return {};

        const effects = {};
        for (const [key, value] of Object.entries(stat.effects)) {
            if (typeof value === 'number') {
                effects[key] = characterEffectValue(value, level, THRESHOLD_EFFECTS.has(key));
            } else if (Array.isArray(value)) {
                effects[key] = value.filter(v => characterThresholdMet(v, level)).length;
            }
        }
        return effects;
    }

    /**
     * Replace the early default stat values with a starter job's modifiers.
     * Unknown ids are ignored. Called after the player picks a job (#1299).
     * @param {Record<string, number>} modifiers
     */
    applyStartingStats(modifiers) {
        if (!modifiers || typeof modifiers !== 'object') return;
        for (const [id, raw] of Object.entries(modifiers)) {
            if (!Object.prototype.hasOwnProperty.call(this.stats, id)) continue;
            const n = Number(raw);
            if (!Number.isFinite(n)) continue;
            const max = STATS[id]?.maxLevel ?? 100;
            this.stats[id] = characterStartingStat(n, max);
        }
    }

    /**
     * Perform training activity
     */
    train(activityId) {
        const activity = TRAINING_ACTIVITIES.find(a => a.id === activityId);
        if (!activity) return { success: false, reason: 'Invalid activity' };

        const results = {
            success: true,
            activity,
            gains: {},
            levelUps: []
        };

        // Apply stat gains
        for (const [statId, xpGain] of Object.entries(activity.stats)) {
            // XP gain scaled by luck (Rust: characterTrainingGain)
            const actualGain = characterTrainingGain(xpGain, this.stats.luck);

            const result = this.addExperience(statId, actualGain);
            results.gains[statId] = actualGain;

            if (result.leveled) {
                results.levelUps.push({
                    stat: statId,
                    newLevel: result.newLevel,
                    levelsGained: result.levelsGained
                });
            }
        }

        return results;
    }

    /**
     * Get all stats as array for UI
     */
    getAllStats() {
        return Object.keys(STATS).map(id => this.getStatDetails(id));
    }

    /**
     * Calculate total stat-based bonuses
     */
    getTotalBonuses() {
        const s = this.stats;
        return characterTotalBonuses(
            Number(s.intelligence), Number(s.analytics), Number(s.focus),
            Number(s.stamina), Number(s.charisma), Number(s.luck)
        );
    }

    /**
     * Serialize for saving
     */
    toJSON() {
        return {
            stats: this.stats,
            xp: this.xp,
            experience: this.xp, // Keep for backward compatibility
            ethics: this.ethics,
            visualStage: this.visualStage,
            visuals: this.visuals
        };
    }

    /**
     * Load from saved data
     */
    fromJSON(data) {
        if (!data) return;
        this.stats = { ...this.stats, ...data.stats };
        // Handle both xp (new) and experience (old saves) for backward compatibility
        if (data.xp) {
            this.xp = { ...this.xp, ...data.xp };
        } else if (data.experience) {
            this.xp = { ...this.xp, ...data.experience };
        }
        // Ethics and appearance used to reset on every reload (#1720, #997)
        if (typeof data.ethics === 'number') this.ethics = data.ethics;
        if (data.visualStage) this.visualStage = data.visualStage;
        if (data.visuals && typeof data.visuals === 'object') this.visuals = { ...this.visuals, ...data.visuals };
    }
}

// Ethics beyond +/- this value reads as good/evil; inside it is neutral
CharacterStats.ALIGNMENT_THRESHOLD = 30;

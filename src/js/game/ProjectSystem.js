/**
 * ProjectSystem.js
 * Manages active projects, progress, and stage transitions.
 */
import { CONTRACTS } from './ProjectDatabase.js';
import {
    projectIdleCheck, projectWorkTick, projectBugChance,
    projectStageCarry, projectRequirementMet, projectReputationChange, projectDataPoints,
    characterTrainingGain
} from '../wasm/core.js';
import { grantWorkReward } from './work/workRewards.js';
import {
    stageWorkMultiplier,
    cleaningBugChance,
    effectiveCreativity,
    isCreativeStage,
    isCleaningStage,
    libraryRequirementMet
} from './LibraryEffects.js';

/**
 * Contract xpReward keys are data-science skills. Python and SQL train
 * Python/SQL; statistics trains Statistics (#572). Other skills map onto
 * the core stat they exercise so project XP is not dropped (#2041).
 */
export const SKILL_TO_STAT = {
    python: 'python_sql',
    data_engineering: 'focus',
    statistics: 'statistics',
    machine_learning: 'intelligence',
    sql: 'python_sql',
    communication: 'charisma',
    charisma: 'charisma',
    // AI-training knowledge (AITrainingStoryline.learnFromModel, #268)
    deep_learning: 'intelligence',
    neural_networks: 'intelligence',
    distributed_training: 'focus'
};

/** Deep-copy a contract so stage edits never mutate the module-level CONTRACTS (#1792) */
function cloneContract(contract) {
    if (typeof structuredClone === 'function') return structuredClone(contract);
    return JSON.parse(JSON.stringify(contract));
}

export class ProjectSystem {
    /** In-game days without work before an active project counts as idle (#263) */
    static IDLE_DAYS = 3;
    /** Minimum days between two idle reminders for the same project (#263) */
    static IDLE_REMIND_EVERY = 3;

    constructor(gameState) {
        this.gameState = gameState;

        this.activeProject = null; // Currently working on
        this.availableContracts = []; // List of available jobs

        this.completedProjects = [];
        this.projectHistory = {}; // { id: count }

        // Result of the last stage/project completion, consumed by checkProgress()
        this.lastResult = null;

        // Refresh contracts on init
        this.refreshContracts();
    }

    /**
     * Generate available contracts based on player stats
     */
    refreshContracts() {
        const completed = new Set(this.completedProjects || []);
        const activeId = this.activeProject?.id;
        // Completed and in-progress contracts are not offered again (#1790)
        this.availableContracts = CONTRACTS.filter(contract =>
            !completed.has(contract.id) &&
            contract.id !== activeId &&
            this.meetsRequirements(contract)
        );
        return this.availableContracts;
    }

    /**
     * Whether the player qualifies for a contract.
     * - 'reputation' lives on gameState, not CharacterStats (#1110, #2363)
     * - fails closed when the stat store is unavailable (#1519)
     */
    meetsRequirements(contract) {
        // Selenium / Scikit-Learn gate whole contracts; no library means open (#2418)
        if (!libraryRequirementMet(this.gameState, contract)) return false;
        const req = contract?.requirements;
        if (!req) return true;
        // Comparisons run in Rust (projectRequirementMet); a missing or
        // non-numeric actual value fails closed (NaN).
        if (req.stat) {
            let value;
            if (req.stat === 'reputation') {
                value = this.gameState.reputation;
            } else if (typeof this.gameState.characterStats?.getStat === 'function') {
                value = this.gameState.characterStats.getStat(req.stat);
            }
            const actual = typeof value === 'number' ? value : NaN;
            if (!projectRequirementMet(true, Number(req.value), actual)) return false;
        }
        const rep = Number(this.gameState.reputation || 0);
        if (!projectRequirementMet(req.reputation !== undefined, Number(req.reputation), rep)) {
            return false;
        }
        // Complex contracts ask for AI intelligenceRating, not a player stat (#1806).
        // Fail closed when the companion is missing or still too dim.
        const rating = Number(this.gameState?.aiSystem?.intelligenceRating);
        if (!projectRequirementMet(req.aiIntelligence !== undefined, Number(req.aiIntelligence), rating)) {
            return false;
        }
        return true;
    }

    /**
     * Start a new project
     */
    startProject(contractId) {
        if (this.activeProject) return { success: false, reason: "Already working on a project." };

        const contract = CONTRACTS.find(c => c.id === contractId);
        if (!contract) return { success: false, reason: "Contract not found." };
        if ((this.completedProjects || []).includes(contractId)) {
            return { success: false, reason: "You already completed this contract." };
        }
        // Re-validate at accept time, like ContractSystem.acceptContract (#163)
        if (!this.meetsRequirements(contract)) {
            return { success: false, reason: "You don't meet this contract's requirements yet." };
        }

        this.activeProject = {
            ...cloneContract(contract),
            currentStageIndex: 0,
            stageProgress: 0, // 0 to maxProgress
            totalProgress: 0,
            startTime: Date.now(),
            // In-game days, for the idle-work reminder (#263)
            startDay: this.currentDay(),
            lastWorkedDay: this.currentDay()
        };
        this.lastResult = null;
        this.availableContracts = this.availableContracts.filter(c => c.id !== contractId);

        return { success: true, project: this.activeProject };
    }

    /**
     * Work on the current project (called by Game Loop)
     * @param {number} workPower - Base work amount per tick
     * @param {function} [rng] - Random source for cleaning bugs. Omitted in
     *   tests and direct calls so progress stays deterministic; the work
     *   loop passes Math.random (#2418).
     */
    workOnProject(workPower, rng = null) {
        if (!this.activeProject) return null;

        const stages = this.activeProject.stages;
        const stage = Array.isArray(stages) ? stages[this.activeProject.currentStageIndex] : null;
        // Corrupt/old project data: nothing to work on (#1112)
        if (!stage || !(stage.maxProgress > 0)) return null;

        // AI Bonus Check. Speed feeds every stage; intelligence is per type (#1806).
        const ai = this.gameState.aiSystem;
        let aiBonus = 0;
        if (ai) {
            aiBonus = ai.processingPower || 0;
        }
        const intel = typeof ai?.modifiersForStage === 'function'
            ? ai.modifiersForStage(stage)
            : { work: 0, errorCut: 0 };
        const intelligenceWork = Number(intel?.work) > 0 ? Number(intel.work) : 0;
        const errorCut = Number(intel?.errorCut) > 0 ? Number(intel.errorCut) : 0;

        // Creativity speeds game-dev / creative stages only (#2418)
        const creativityWork = isCreativeStage(stage) ? effectiveCreativity(this.gameState) : 0;

        // A better rig (RAM, SSD, monitors) makes the same work go further (#1686).
        // Learned libraries multiply scraping (static) and cleaning on top (#2418).
        const hardwareMultiplier = this.gameState.hardwareManager?.getProductivityMultiplier?.() || 1;
        const libraryMultiplier = stageWorkMultiplier(this.gameState, stage);
        // A cleaning bug wastes half this tick. RegEx halves how often that happens (#2418).
        // intelligenceRating lowers that chance (#1806). No rng: direct calls stay exact.
        const cleaning = isCleaningStage(stage);
        const bugChance = projectBugChance(cleaningBugChance(this.gameState), errorCut);
        // The rng is only drawn for cleaning stages, as before
        const roll = cleaning && typeof rng === 'function' ? rng() : NaN;

        // Stage work, bug roll, progress totals and the stage check run in Rust (projectWorkTick)
        const tick = projectWorkTick({
            workPower: Number(workPower),
            aiBonus,
            creativityWork,
            intelligenceWork,
            hardwareMultiplier,
            libraryMultiplier,
            isCleaningStage: cleaning,
            roll,
            bugChance,
            stageProgress: Number(this.activeProject.stageProgress),
            totalProgress: Number(this.activeProject.totalProgress),
            maxProgress: Number(stage.maxProgress)
        });
        const bugged = tick.bugged;
        const effectiveWork = tick.effectiveWork;

        if (bugged) this.activeProject.cleaningBugs = (this.activeProject.cleaningBugs || 0) + 1;
        this.activeProject.stageProgress = tick.stageProgress;
        if (effectiveWork > 0) this.activeProject.lastWorkedDay = this.currentDay();
        // totalProgress tracks all work put into the project (#1517)
        this.activeProject.totalProgress = tick.totalProgress;

        // Check stage completion
        if (tick.stageComplete) {
            const result = this.completeStage();
            this.lastResult = result;
            return result;
        }

        return {
            status: 'working',
            stage: stage.name,
            progress: (this.activeProject.stageProgress / stage.maxProgress) * 100,
            bugged
        };
    }

    /**
     * Complete the current stage
     */
    completeStage() {
        if (!this.activeProject || !this.activeProject.stages) return null;
        
        const currentIndex = this.activeProject.currentStageIndex || 0;
        const stage = this.activeProject.stages[currentIndex];
        
        if (!stage) return null;

        // Move to next stage, carrying overshoot into it (#1117, #1518, #1789)
        const progressBefore = Number(this.activeProject.stageProgress);
        const stageMax = Number(stage.maxProgress);
        this.activeProject.currentStageIndex = (currentIndex + 1);
        this.activeProject.stageProgress = 0;

        // Check if Project is fully complete
        if (this.activeProject.currentStageIndex >= this.activeProject.stages.length) {
            return this.completeProject();
        }

        const nextStage = this.activeProject.stages[this.activeProject.currentStageIndex];
        // Overflow never completes more than one stage per tick (projectStageCarry)
        this.activeProject.stageProgress = projectStageCarry(
            progressBefore, stageMax, Number(nextStage?.maxProgress)
        );
        return {
            status: 'stage_complete',
            nextStage: nextStage || null
        };
    }

    /**
     * Complete the entire project
     */
    completeProject() {
        if (!this.activeProject) return null;
        
        const project = this.activeProject;

        // Rewards
        // Pay counts as weekly (taxed) income (#1989); shared with the other
        // work systems (#267). Reputation is granted below.
        if (project.reward) grantWorkReward(this.gameState, { money: project.reward });
        
        const xpGained = {};
        if (project.xpReward && this.gameState?.characterStats) {
            const cs = this.gameState.characterStats;
            // Same calibration as CharacterStats.train(): x10 and luck bonus (#2041)
            Object.entries(project.xpReward || {}).forEach(([skill, amount]) => {
                if (typeof cs.addExperience !== 'function' || typeof amount !== 'number') return;
                const statId = SKILL_TO_STAT[skill] || skill;
                // Same formula as CharacterStats.train() (characterTrainingGain)
                const actual = characterTrainingGain(amount, cs.stats?.luck || 0);
                try {
                    cs.addExperience(statId, actual);
                    xpGained[statId] = (xpGained[statId] || 0) + actual;
                } catch (error) {
                    console.warn('Failed to add experience:', error);
                }
            });
        }
        
        if (project.ethics && this.gameState?.characterStats?.modifyEthics) {
            try {
                this.gameState.characterStats.modifyEthics(project.ethics);
            } catch (error) {
                console.warn('Failed to modify ethics:', error);
            }
        }

        // Reputation: shady work (negative ethics) costs reputation instead of
        // earning it like honest work (#1115)
        // Rust: projectReputationChange (NaN ethics = not a number)
        const reputationChange = projectReputationChange(
            Number(project.difficulty),
            typeof project.ethics === 'number' ? project.ethics : NaN
        );
        if (reputationChange !== 0) grantWorkReward(this.gameState, { reputation: reputationChange });

        // Completed projects yield Data Points for training the AI (#1807)
        const dataPoints = projectDataPoints(Number(project.difficulty), Number(project.stages?.length));
        if (this.gameState.aiSystem) {
            this.gameState.aiSystem.dataPoints = (this.gameState.aiSystem.dataPoints || 0) + dataPoints;
        }

        // Track history
        if (project.id) {
            if (!this.completedProjects) this.completedProjects = [];
            this.completedProjects.push(project.id);
            if (!this.projectHistory) this.projectHistory = {};
            this.projectHistory[project.id] = (this.projectHistory[project.id] || 0) + 1;
        }

        this.activeProject = null;
        // Stats/reputation changed: re-evaluate what the player qualifies for (#1116)
        this.refreshContracts();

        return {
            status: 'project_complete',
            project: project,
            reward: project.reward || 0,
            reputationChange,
            xpGained,
            dataPoints
        };
    }

    /** Current in-game day (0 before the clock exists) */
    currentDay() {
        return Number(this.gameState?.timeManager?.totalDays) || 0;
    }

    /**
     * Idle-work reminder, checked once per new day (#263). Returns a reminder
     * when the active project hasn't been worked on for IDLE_DAYS in-game
     * days, at most once every IDLE_REMIND_EVERY days; otherwise null.
     * @param {number} [day] - in-game day (defaults to today)
     * @returns {{message: string, idleDays: number, projectId: string}|null}
     */
    checkIdleWork(day = this.currentDay()) {
        const p = this.activeProject;
        if (!p) return null;
        // Rust decides the reminder (projectIdleCheck, crates/ds-core/src/project.rs)
        const r = projectIdleCheck(
            Number(day), Number(p.lastWorkedDay), Number(p.startDay), Number(p.lastIdleReminderDay)
        );
        // Projects from older saves start their idle clock now
        if (!Number.isFinite(Number(p.lastWorkedDay))) {
            p.lastWorkedDay = Number.isFinite(Number(p.startDay)) ? Number(p.startDay) : day;
        }
        if (!r.remind) return null;
        const idleDays = r.idleDays;
        p.lastIdleReminderDay = day;
        const stage = Array.isArray(p.stages) ? p.stages[p.currentStageIndex]?.name : null;
        return {
            projectId: p.id,
            idleDays,
            message: `"${p.title || p.name || 'Your project'}" has sat idle for ${idleDays} days` +
                `${stage ? ` (stage: ${stage})` : ''}. Work on it from the Career screen, or cancel it.`
        };
    }

    /**
     * Cancel current
     */
    cancelProject() {
        if (!this.activeProject) return { success: false, reason: 'No active project.' };
        const project = this.activeProject;
        this.activeProject = null;
        this.lastResult = null;
        this.refreshContracts();
        return { success: true, project };
    }

    /**
     * Return (and clear) the outcome of the most recent stage/project
     * completion. Called by finishWorkingSession (#1109, #2362).
     */
    checkProgress() {
        const result = this.lastResult;
        this.lastResult = null;
        return result;
    }

    // Serialization
    toJSON() {
        return {
            activeProject: this.activeProject,
            completedProjects: this.completedProjects,
            projectHistory: this.projectHistory
        };
    }

    fromJSON(data) {
        if (!data) return;
        this.activeProject = data.activeProject || null;
        this.completedProjects = data.completedProjects || [];
        this.projectHistory = data.projectHistory || {};
        this.lastResult = null;
        this.refreshContracts();
    }
}

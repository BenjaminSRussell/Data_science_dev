/**
 * EducationSystem.js
 * Manages university courses, degrees, and real-world exams. The catalogs
 * and rules (pass marks, enrollment checks, rewards, degree progress) run in
 * Rust (crates/ds-core/src/education.rs); this class keeps the player's
 * progress, the side effects (stats, news, toasts) and the messages.
 */
import {
    eduCourses, eduDegrees, eduPassRatio, eduRequiredCorrect, eduCanEnroll, eduCourseReward,
    eduNewlyEarned, eduNormalizeCompleted
} from '../wasm/core.js';

const DEGREE_LIST = eduDegrees();

/** Rust reads course ids as strings; nothing else is a catalog id */
const idOrUndefined = id => (typeof id === 'string' ? id : undefined);
const stringIds = list => list.filter(id => typeof id === 'string');

export class EducationSystem {
    // Share of questions needed to pass. With every course at 3+ questions
    // this is reachable without a perfect score (#1265)
    static PASS_RATIO = eduPassRatio();

    // What a degree is worth once earned (#949)
    static DEGREE_REWARDS = Object.fromEntries(DEGREE_LIST.map(d =>
        [d.key, { reputation: d.reputation, stats: Object.fromEntries(d.stats) }]));

    /**
     * Correct answers needed to pass an exam of `total` questions
     */
    static requiredCorrect(total) {
        return eduRequiredCorrect(Number(total));
    }

    constructor(gameState) {
        this.gameState = gameState;

        this.degrees = Object.fromEntries(DEGREE_LIST.map(d =>
            [d.key, { name: d.name, acquired: false, reqs: [...d.reqs] }]));

        this.completedCourses = [];

        // Course catalog with its question bank (fresh objects per instance)
        this.courses = Object.fromEntries(eduCourses().map(c => [c.id, c]));
    }

    /** Rust's enrollment checks: { error, missing, cost } */
    enrollmentCheck(courseId) {
        return eduCanEnroll(idOrUndefined(courseId), stringIds(this.completedCourses), Number(this.gameState?.money));
    }

    /** Every enrollment check, without charging anything */
    canEnroll(courseId) {
        const r = this.enrollmentCheck(courseId);
        if (r.error === 'completed') return { success: false, message: "Course already completed." };
        if (r.error === 'unknown') return { success: false, message: "Unknown course." };
        if (r.error === 'prereqs') {
            const names = r.missing.map(p => this.courses[p]?.name || p).join(', ');
            return { success: false, message: `Prerequisites not met: ${names}.` };
        }
        if (r.error === 'funds') return { success: false, message: "Cannot afford tuition." };
        return { success: true };
    }

    enroll(courseId) {
        const check = this.canEnroll(courseId);
        if (!check.success) return check;
        const course = this.courses[courseId];

        this.gameState.money -= this.enrollmentCheck(courseId).cost;
        return { success: true, message: `Enrolled in ${course.name}. Good luck!` };
    }

    completeCourse(courseId) {
        // Only real catalog courses count (#1424)
        if (!this.courses[courseId]) return false;
        if (!this.completedCourses.includes(courseId)) {
            this.completedCourses.push(courseId);

            // Award direct rewards based on course
            const course = this.courses[courseId];
            if (course) {
                const reward = this.calculateCourseReward(course);

                // Award XP to relevant stats
                if (this.gameState.characterStats) {
                    for (const [stat, xp] of Object.entries(reward.stats)) {
                        this.gameState.characterStats.addExperience(stat, xp);
                    }
                }

                // Award money
                this.gameState.money += reward.money;

                // Award reputation
                this.gameState.reputation += reward.reputation;
            }

            this.checkDegrees();
            return true;
        }
        return false;
    }

    calculateCourseReward(course) {
        // Intro courses pay more than the default
        const r = eduCourseReward(idOrUndefined(course.id));
        return { stats: Object.fromEntries(r.stats), money: r.money, reputation: r.reputation };
    }

    checkDegrees({ silent = false } = {}) {
        const acquired = Uint8Array.from(DEGREE_LIST.map(d => (this.degrees[d.key]?.acquired ? 1 : 0)));
        const earned = [];
        for (const i of eduNewlyEarned(acquired, stringIds(this.completedCourses))) {
            const key = DEGREE_LIST[i].key;
            const degree = this.degrees[key];
            degree.acquired = true;
            earned.push(key);
            if (silent) continue; // re-deriving on load: no news, no double rewards
            this.gameState.newsManager?.addNews({ text: `Player earned a ${degree.name}!`, category: 'career', sentiment: 'positive' });
            this.applyDegreeReward(key);
        }
        return earned;
    }

    /** A degree now pays off: reputation plus stat XP (#949) */
    applyDegreeReward(key) {
        const reward = EducationSystem.DEGREE_REWARDS[key];
        if (!reward || !this.gameState) return null;
        this.gameState.reputation = (Number(this.gameState.reputation) || 0) + reward.reputation;
        const stats = this.gameState.characterStats;
        if (typeof stats?.addExperience === 'function') {
            for (const [stat, xp] of Object.entries(reward.stats)) stats.addExperience(stat, xp);
        }
        this.gameState.showToast?.(`${this.degrees[key]?.name}: +${reward.reputation} reputation`, 'success');
        return reward;
    }

    hasDegree(key) {
        return !!this.degrees[key]?.acquired;
    }

    // Serialization
    toJSON() {
        return {
            completedCourses: this.completedCourses,
            degrees: this.degrees
        };
    }

    fromJSON(data) {
        if (!data || typeof data !== 'object') return;
        // Tolerate a corrupt list: keep unique catalog course ids only (#1425)
        const list = Array.isArray(data.completedCourses) ? data.completedCourses : [];
        this.completedCourses = eduNormalizeCompleted(stringIds(list));
        // Merge degree progress; a bad entry must not abort the load (#2164)
        if (data.degrees && typeof data.degrees === 'object') {
            for (const key in data.degrees) {
                const saved = data.degrees[key];
                if (this.degrees[key] && saved && typeof saved === 'object') {
                    this.degrees[key].acquired = saved.acquired === true;
                }
            }
        }
        // Re-derive from completed courses rather than trusting a frozen flag (#2163)
        this.checkDegrees({ silent: true });
    }
}

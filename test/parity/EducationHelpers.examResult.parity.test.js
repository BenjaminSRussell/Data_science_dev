/**
 * Parity for the exam result math (FINISH item 14): the live finishExam (Rust/WASM percentage and
 * pass rule) must show the same score text and PASSED/FAILED status as the frozen pre-port rule,
 * over every exam size up to 40 questions and every correct count.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { finishExam } from '../../src/js/helpers/EducationHelpers.js';
import { EducationSystem } from '../../src/js/game/EducationSystem.js';
import { referenceExamPercent, referenceExamPassed } from './reference/EducationExamResult.js';

function mountExamDom() {
    document.body.innerHTML = `
        <div id="exam-questions"></div><div id="exam-results" class="hidden"></div>
        <span id="exam-score"></span><span id="exam-status"></span>
        <button id="btn-close-exam"></button>`;
}

describe('exam result parity (Rust/WASM vs frozen reference)', () => {
    beforeEach(() => mountExamDom());

    it('shows the same percentage and pass status for every size and correct count', () => {
        let checked = 0;
        for (let total = 0; total <= 40; total++) {
            for (let score = 0; score <= total; score++) {
                mountExamDom();
                const questions = Array.from({ length: total }, () => ({ correct: 0, options: [] }));
                const game = {
                    currentExam: { questions, score, currentQuestionIndex: total, courseId: null },
                    gameState: {},
                    audioManager: { play: () => {} },
                    showToast: () => {},
                };
                if (total === 0) {
                    // finishExam returns early when there are no questions; the reference agrees
                    // that an empty exam shows 0 and is not a pass, checked directly below.
                    expect(referenceExamPercent(score, total)).toBe(0);
                    expect(referenceExamPassed(score, total, (t) => EducationSystem.requiredCorrect(t))).toBe(false);
                    continue;
                }
                finishExam(game);
                const pct = Number(document.getElementById('exam-score').textContent);
                const status = document.getElementById('exam-status').textContent;
                const refPct = referenceExamPercent(score, total);
                const refPassed = referenceExamPassed(score, total, (t) => EducationSystem.requiredCorrect(t));
                expect(pct, `score ${score}/${total}`).toBe(refPct);
                expect(status === 'PASSED!', `pass at ${score}/${total}`).toBe(refPassed);
                checked++;
            }
        }
        expect(checked).toBeGreaterThan(800);
    });
});

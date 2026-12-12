/**
 * Frozen pre-port copy of the finishExam percentage and pass rule (course progress math,
 * FINISH item 14). Uses the same required-correct rule as EducationSystem.
 */
export function referenceExamPercent(score, total) {
    return total > 0 ? Math.round((score / total) * 100) : 0;
}

export function referenceExamPassed(score, total, requiredCorrect) {
    return total > 0 && score >= requiredCorrect(total);
}

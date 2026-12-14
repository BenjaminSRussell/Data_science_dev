import { relationshipStageIndex, tableRelationshipStages } from '../wasm/core.js';

/**
 * The one relationship-stage scale for every 0-100 relationship number
 * (#916, #566). Stage names, order and floors follow the character design
 * docs' "Standard Dialogue Progression" (Stranger / Friendly / Acquaintance /
 * Friend / Close Friend) and the NPC dialogue files, whose `stages` objects
 * are keyed by these tiers. There is no "best friend" stage in any doc.
 */
// Rows live in Rust (crates/ds-core/src/tables/relationship_stages.rs); frozen
// here exactly as the original literal was (each row, then the array).
export const RELATIONSHIP_STAGES = Object.freeze(tableRelationshipStages().map((stage) => Object.freeze(stage)));

/**
 * Stage for a relationship value; non-numbers count as 0.
 * @param {number} level 0-100
 * @returns {{tier: string, label: string, min: number, color: string}}
 */
export function relationshipStage(level) {
    // Rust: relationshipStageIndex (last tier whose floor is reached; non-finite counts as 0)
    return RELATIONSHIP_STAGES[relationshipStageIndex(Number(level))];
}

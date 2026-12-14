/**
 * RealisticDialogueSystem.js
 * Generates realistic, natural dialogue that feels authentic.
 *
 * Keep (#1596). Fallback flavor text for greetings, generic reactions,
 * farewells, and breakups. Authored NPC dialogue stays canonical.
 * See docs/reviews/realistic-dialogue-system.md.
 *
 * The rules (thresholds, which pattern list a line comes from, the emotion a
 * relationship implies, breakup line choice, random-draw cutoffs) are Rust/WASM
 * (crates/ds-core/src/realistic_dialogue.rs). The text, the string-to-code
 * mapping, Number() coercion and the Math.random draws stay here.
 */

import {
    realisticSituationIsConflict,
    realisticSituationIsCrisis,
    realisticUsesRelationship,
    realisticDialoguePattern,
    realisticDetermineEmotion,
    realisticBreakupLine,
    realisticIsWarm,
    realisticRandomIndex,
    realisticFillerFires,
    realisticFillerIsSuffix,
    realisticTrailsOff
} from '../wasm/core.js';

// One set of relationship thresholds for every method (#1598)
export const RELATIONSHIP = {
    WARM: 60,   // happy reactions, positive responses
    CLOSE: 80,  // strongest happiness
    COLD: 30    // anger, conflict
};

// Emotions that make a speaker trail off (#1595)
const UNCERTAIN_EMOTIONS = new Set(['worried', 'sad', 'nervous', 'uncertain', 'confused']);

// DialogueTree.repairGraph invents these nodes. The live conversation speaks
// them with generateEmotionalResponse instead of the static library (#2272).
export const SOCIAL_REACTION_ACTIONS = {
    compliment: 'help',
    compliment_elaborate: 'help',
    empathize: 'help',
    life_empathize: 'help',
    past_empathize: 'help',
    personal_empathize: 'help',
    personal_support: 'help',
    gifts_thank: 'help',
    deep_connect: 'help'
};

const HOSTILE_PERSONALITIES = new Set(['hostile', 'aggressive']);

// Codes shared with realistic_dialogue.rs. Strict equality, as the JS compared.
const SITUATION_CODE = (s) => (s === 'goodbye' ? 1 : s === 'crisis' ? 2 : s === 'conflict' ? 3 : 0);
const EMOTION_CODE = (e) => (e === 'neutral' ? 1 : e === 'happy' ? 2 : e === 'angry' ? 3 : e === 'worried' ? 4 : 0);
const PERSONALITY_CODE = (p) => (p === 'friendly' ? 1 : p === 'professional' ? 2 : 0);
const EMOTION_NAMES = ['neutral', 'neutral', 'happy', 'angry', 'worried'];
const BREAKUP_REASON_CODE = (r) => (r === 'ethics' ? 1 : r === 'neglect' ? 2 : r === 'money' ? 3 : r === 'betrayal' ? 4 : 0);
const PATTERN_KEYS = [
    ['goodbye', 'emotional'], ['goodbye', 'formal'], ['goodbye', 'casual'],
    ['concern', 'high'], ['concern', 'low'],
    ['happiness', 'strong'], ['happiness', 'mild'],
    ['anger', 'strong'], ['anger', 'mild'],
    ['greeting', 'friendly'], ['greeting', 'formal'], ['greeting', 'casual']
];
const SPEAK_WORRIED = 16;
const BREAKUP_LINES = [
    "I can't do this anymore. The person you're becoming... it's not who I fell in love with. I'm sorry.",
    "This isn't working. We want different things. I think it's best if we go our separate ways.",
    "You're never around. You're always working, always focused on your career. I need someone who's actually present.",
    "I can't keep living like this. The stress, the uncertainty... I need stability. I'm leaving.",
    // (#1552)
    "I trusted you with everything, and you threw it away. I can't even look at you right now.",
    "I don't trust you anymore. And without trust, there's nothing left here.",
    "I think we need to talk. This relationship isn't working for me anymore."
];

/**
 * Situation for a live greeting: anger and fear change the pool, otherwise casual.
 */
export function conversationSituation(npc, relationship, emotionalState) {
    const rel = Number(relationship) || 0;
    if (realisticSituationIsConflict(Number(emotionalState?.anger), rel, HOSTILE_PERSONALITIES.has(npc?.personality))) {
        return 'conflict';
    }
    if (realisticSituationIsCrisis(Number(emotionalState?.fear) || 0)) return 'crisis';
    return 'casual';
}

// How each personality colours a reaction (#1597)
const PERSONALITY_STYLE = {
    professional: {
        betrayal: { high_relationship: "I expected better from you. This changes things between us.", low_relationship: "Noted. I won't make the mistake of relying on you again." }
    },
    blunt: {
        betrayal: { high_relationship: "That was a lousy thing to do, and you know it.", low_relationship: "Figures. Don't expect anything from me now." }
    },
    shy: {
        betrayal: { high_relationship: "I... I thought we were friends.", low_relationship: "I guess I shouldn't have trusted you." }
    }
};

export class RealisticDialogueSystem {
    constructor() {
        this.dialoguePatterns = this.initializePatterns();
    }

    initializePatterns() {
        return {
            greeting: {
                casual: [
                    "Hey, what's up?",
                    "Oh hey! How's it going?",
                    "Hey there. How are you doing?",
                    "Oh, hi! I didn't expect to see you here."
                ],
                formal: [
                    "Hello, how can I help you?",
                    "Good to see you. What brings you here?",
                    "Hello there. How are things?",
                    "Hi. What can I do for you?"
                ],
                friendly: [
                    "Hey! So good to see you!",
                    "Oh my gosh, hi! How have you been?",
                    "Hey friend! What's going on?",
                    "Hi! I was just thinking about you."
                ]
            },
            concern: {
                low: [
                    "I'm a little worried about...",
                    "Something's been on my mind...",
                    "I don't want to be a bother, but...",
                    "Can I talk to you about something?"
                ],
                high: [
                    "I'm really concerned about this.",
                    "This is serious. We need to talk.",
                    "I'm worried sick about...",
                    "Something bad is happening and..."
                ]
            },
            anger: {
                mild: [
                    "I'm frustrated, okay?",
                    "This is annoying me.",
                    "I'm not happy about this.",
                    "Come on, really?"
                ],
                strong: [
                    "I'm really upset about this.",
                    "This is unacceptable.",
                    "I can't believe this is happening.",
                    "You know what? This isn't okay."
                ]
            },
            happiness: {
                mild: [
                    "That's great!",
                    "Oh nice, I'm happy for you.",
                    "That's awesome!",
                    "Cool, that sounds good."
                ],
                strong: [
                    "Oh my gosh, that's amazing!",
                    "I'm so happy for you!",
                    "That's incredible! Congratulations!",
                    "Wow, that's fantastic news!"
                ]
            },
            goodbye: {
                casual: [
                    "Alright, I'll see you later.",
                    "Okay, catch you later.",
                    "See ya!",
                    "Talk to you soon."
                ],
                formal: [
                    "Goodbye. Take care.",
                    "Have a good day.",
                    "Until next time.",
                    "Farewell."
                ],
                emotional: [
                    "I'll miss you.",
                    "Take care of yourself, okay?",
                    "I hope we can talk again soon.",
                    "Stay safe."
                ]
            }
        };
    }

    /**
     * Generate realistic dialogue based on context
     */
    generateDialogue(context) {
        const {
            speaker,
            emotion = 'neutral',
            relationship = 50,
            situation = 'casual',
            personality = 'friendly'
        } = context;

        // The situation picks the kind of line first (#112), then emotion, then
        // personality. Each branch that reads the relationship compares it once, so
        // it is coerced once, and only on those branches.
        const situationCode = SITUATION_CODE(situation);
        const emotionCode = EMOTION_CODE(emotion);
        const rel = realisticUsesRelationship(situationCode, emotionCode) ? Number(relationship) : NaN;
        const code = realisticDialoguePattern(situationCode, emotionCode, PERSONALITY_CODE(personality), rel);
        const [category, intensity] = PATTERN_KEYS[code & 15];
        const dialogue = this.getRandomPattern(category, intensity);

        // Add filler words and natural speech patterns
        return this.addNaturalSpeech(dialogue, personality, code & SPEAK_WORRIED ? 'worried' : emotion);
    }

    /**
     * Add natural speech patterns
     */
    addNaturalSpeech(text, personality, emotion = 'neutral') {
        // Add "um", "like", "you know" based on personality
        if (personality === 'casual' && realisticFillerFires(Math.random())) {
            const fillers = ['um', 'like', 'you know', 'I mean'];
            const filler = fillers[realisticRandomIndex(Math.random(), fillers.length)];
            if (realisticFillerIsSuffix(Math.random())) {
                return `${text} ${filler}...`;
            } else {
                return `${filler}, ${text}`;
            }
        }

        // Trail off only when the speaker is actually uncertain (#1595)
        if (UNCERTAIN_EMOTIONS.has(emotion) && realisticTrailsOff(Math.random())) {
            return `${text}...`;
        }

        return text;
    }

    /**
     * Get random pattern from category
     */
    getRandomPattern(category, intensity) {
        const patterns = this.dialoguePatterns[category]?.[intensity];
        if (!patterns || patterns.length === 0) {
            return "Hello.";
        }
        return patterns[realisticRandomIndex(Math.random(), patterns.length)];
    }

    /**
     * Generate relationship-specific dialogue
     */
    generateRelationshipDialogue(npc, relationship, situation) {
        const personality = npc.personality || 'friendly';
        const emotion = this.determineEmotion(relationship, situation);

        return this.generateDialogue({
            speaker: npc.name,
            emotion,
            relationship,
            situation,
            personality
        });
    }

    /**
     * Determine emotion based on relationship and situation
     */
    determineEmotion(relationship, situation) {
        return EMOTION_NAMES[realisticDetermineEmotion(Number(relationship), SITUATION_CODE(situation))];
    }

    /**
     * Generate breakup dialogue (for romantic relationships)
     */
    generateBreakupDialogue(relationship, reason) {
        const reasonCode = BREAKUP_REASON_CODE(reason);
        // Only the ethics and betrayal lines read the relationship
        const rel = reasonCode === 1 || reasonCode === 4 ? Number(relationship) : NaN;
        return BREAKUP_LINES[realisticBreakupLine(rel, reasonCode)];
    }

    /**
     * Generate emotional response to player actions
     */
    generateEmotionalResponse(action, npc, currentRelationship) {
        const responses = {
            'betrayal': {
                high_relationship: "I can't believe you did that. I trusted you.",
                low_relationship: "I knew I couldn't trust you. This confirms it."
            },
            'help': {
                positive: "Thank you so much. I really needed that.",
                negative: "I appreciate it, but I can handle this myself."
            }
        };

        const personality = npc?.personality;
        const category = { ...(responses[action] || {}), ...(PERSONALITY_STYLE[personality]?.[action] || {}) };
        if (!responses[action]) return "I see.";

        const text = realisticIsWarm(Number(currentRelationship))
            ? (category.positive || category.high_relationship || "Okay.")
            : (category.negative || category.low_relationship || "Fine.");
        // Casual speakers still get their fillers (#1597)
        return personality === 'casual' ? this.addNaturalSpeech(text, personality) : text;
    }
}

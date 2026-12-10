/**
 * Frozen pre-port greeting selection from NPCManager.js (item 30 greeting slice parity
 * reference): getGreetingPool, getDynamicGreeting and the template pick in startConversation,
 * copied verbatim apart from taking the template table as an argument.
 */

export function referenceGreetingPool(DIALOGUE_TEMPLATES, relationship, isFirstMeeting) {
    if (isFirstMeeting) {
        return DIALOGUE_TEMPLATES.first_meeting;
    // Boundaries follow RELATIONSHIP_STAGES: stranger/friendly (<40),
    // acquaintance (<60), friend (<80), close friend
    } else if (relationship < 40) {
        return DIALOGUE_TEMPLATES.low_relationship;
    } else if (relationship < 60) {
        return DIALOGUE_TEMPLATES.medium_relationship;
    } else if (relationship < 80) {
        return DIALOGUE_TEMPLATES.high_relationship;
    } else {
        return DIALOGUE_TEMPLATES.max_relationship;
    }
}

export function referenceDynamicGreeting(npc, relationship, rootNode) {
    if (rootNode && rootNode.text) {
        return rootNode.text;
    }

    // Fallback greeting generation
    const personalityGreetings = {
        friendly: [
            "Hey! Great to see you!",
            "Hi there! How's it going?",
            "Hello! Always happy to chat!"
        ],
        professional: [
            "Good day. How can I assist you?",
            "Hello. What brings you here?",
            "Greetings. How may I help?"
        ],
        competitive: [
            "Oh, it's you. What do you want?",
            "Hey. Still trying to keep up?",
            "What's up? Got something to prove?"
        ],
        mysterious: [
            "...",
            "You again.",
            "*nods silently*"
        ],
        generous: [
            "Hello! I'm here to help!",
            "Hi! Need anything?",
            "Welcome! What can I do for you?"
        ]
    };

    const greetings = personalityGreetings[npc.personality] || personalityGreetings.friendly;
    return greetings[Math.floor(Math.random() * greetings.length)];
}

export function referenceTemplatePick(greetingPool) {
    return greetingPool[Math.floor(Math.random() * greetingPool.length)].text;
}

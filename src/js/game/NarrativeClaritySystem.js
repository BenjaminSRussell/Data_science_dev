/**
 * NarrativeClaritySystem.js
 * Enhances story clarity with context, explanations, and narrative guidance
 * Provides clear story progression and character motivations
 */

import {
    clarityPhaseForDays, clarityOpeningChapter, clarityWealthBand, clarityEthicsBand, clarityExtraThemes,
    claritySituationIndex, claritySituationNotes, clarityRelationshipTier, clarityRecommendationFocus,
    clarityBestChoice, clarityCloseRelationship, claritySocialBand,
} from '../wasm/core.js';

// Phase, chapter, band, situation, tier and recommendation rules come from Rust/WASM
// (crates/ds-core/src/narrative_clarity.rs); this file keeps the texts and lookups.
const PHASES = ['early', 'mid', 'late', 'endgame'];
const MOTIVATIONS = ['survival', 'stability', 'growth', 'success', 'legacy'];
const ECONOMY_STATES = ['Struggling financially', 'Making ends meet', 'Comfortable', 'Wealthy', 'Extremely wealthy'];
const TIERS = ['low', 'medium', 'high'];

const PHASE_SITUATIONS = [
    {
        title: 'Starting Out',
        description: 'You\'ve just arrived in Data City. Everything is new, and you\'re trying to find your footing. Every decision matters as you build your career from the ground up.',
        goals: ['Get your first job', 'Learn the basics', 'Meet people', 'Survive financially']
    },
    {
        title: 'Building Foundations',
        description: 'You\'re starting to understand how this city works. You\'ve made some connections and learned valuable skills. Now it\'s time to prove yourself and climb the ladder.',
        goals: ['Build reputation', 'Complete projects', 'Strengthen relationships', 'Save money']
    },
    {
        title: 'Rising Star',
        description: 'People are starting to notice your work. You have opportunities opening up, but also more responsibilities. The stakes are getting higher.',
        goals: ['Reach senior positions', 'Make major decisions', 'Build your network', 'Establish your reputation']
    },
    {
        title: 'Established Professional',
        description: 'You\'ve become a recognized name in Data City. Your choices have shaped your path, and you\'re seeing the consequences of your decisions. The city responds to who you\'ve become.',
        goals: ['Reach the top', 'Complete your story', 'Leave your mark', 'Achieve your goals']
    },
    {
        title: 'Master of Your Domain',
        description: 'You\'ve reached the pinnacle. Your journey has been long, and you\'ve shaped Data City through your actions. What legacy will you leave?',
        goals: ['Reflect on your journey', 'Help others', 'Build something lasting', 'Complete your story']
    }
];

export class NarrativeClaritySystem {
    constructor(gameState) {
        this.gameState = gameState;
        // Context is derived from live game state on every call
        // (getNarrativeContext); the old cached this.narrativeContext was
        // never read or updated (#1528)
    }

    /** Short player-facing descriptions of each motivation (#1533) */
    static MOTIVATION_TEXT = {
        survival: 'Survival: keep the lights on.',
        stability: 'Stability: build a safety net.',
        growth: 'Growth: turn skills into opportunities.',
        success: 'Success: make your mark.',
        legacy: 'Legacy: build something that outlasts you.'
    };

    static CHAPTERS = {
        early: 'Chapter 2: Finding Your Way',
        mid: 'Chapter 3: Building Your Reputation',
        late: 'Chapter 4: The Climb',
        endgame: 'Chapter 5: At The Top'
    };

    /** Day-only fallback matching StorylineManager.determinePhase's day bands */
    static phaseForDays(days) {
        return PHASES[clarityPhaseForDays(Number(days))];
    }

    /** Chapter title for a storyline phase (#512) */
    static chapterFor(phase, days = 0) {
        if (phase === 'early' && clarityOpeningChapter(Number(days))) return 'Chapter 1: The Beginning';
        return NarrativeClaritySystem.CHAPTERS[phase] || NarrativeClaritySystem.CHAPTERS.early;
    }

    /**
     * Get narrative context for current game state
     */
    getNarrativeContext() {
        const days = this.gameState.timeManager?.totalDays || 0;
        const rank = this.gameState.rankIndex || 0;
        const money = this.gameState.money || 0;
        const reputation = this.gameState.reputation || 0;
        // Ethics lives on characterStats.ethics, not in the stats table
        const cs = this.gameState.characterStats;
        const ethics = typeof cs?.ethics === 'number' ? cs.ethics : (cs?.getStat?.('ethics') || 0);

        // Chapter follows StorylineManager's phase, the one source of truth
        // for story progress, so the story panel's chapter and phase agree
        // (#512); only the first week of 'early' is split out as Chapter 1
        const phase = this.gameState.storylineManager?.storylinePhase
            ?? NarrativeClaritySystem.phaseForDays(days);
        const chapter = NarrativeClaritySystem.chapterFor(phase, days);

        // Determine player motivation
        const motivation = MOTIVATIONS[clarityWealthBand(Number(money))];

        // Determine themes
        const themes = [];
        const band = clarityEthicsBand(Number(ethics));
        if (band < 0) themes.push('corruption', 'power');
        else if (band > 0) themes.push('integrity', 'justice');
        else themes.push('balance', 'survival');

        const extra = clarityExtraThemes(Number(reputation), Number(rank));
        if (extra & 1) themes.push('influence');
        if (extra & 2) themes.push('leadership');

        return {
            chapter,
            motivation,
            themes,
            days,
            rank: this.gameState.currentRank?.title || 'Unknown',
            situation: this.getSituationDescription(days, money, reputation, ethics)
        };
    }

    /**
     * Get situation description for narrative clarity
     */
    getPhaseSituation(days) {
        const base = PHASE_SITUATIONS[claritySituationIndex(Number(days))];
        return { ...base, goals: [...base.goals] };
    }

    /**
     * The day-based phase, adjusted for where the player actually stands:
     * debt, reputation and ethics change the description and goals (#1529)
     */
    getSituationDescription(days, money = 0, reputation = 0, ethics = 0) {
        const base = this.getPhaseSituation(days);
        const notes = [];
        const goals = [...base.goals];
        const flags = claritySituationNotes(Number(money), Number(reputation), Number(ethics));
        if (flags & 1) {
            notes.push('You\'re in debt, and every choice is shadowed by what you owe.');
            goals.unshift('Get out of debt');
        } else if (flags & 2) {
            notes.push('Money is no longer the problem. What you do with it is.');
        }
        if (flags & 4) {
            notes.push('Your name opens doors across the city.');
            goals.push('Use your influence wisely');
        } else if (flags & 8) {
            notes.push('People in the industry are wary of you.');
            goals.unshift('Repair your reputation');
        }
        if (flags & 16) {
            notes.push('The shortcuts you\'ve taken are starting to follow you.');
        } else if (flags & 32) {
            notes.push('You\'ve earned a reputation for doing things the right way.');
        }
        return {
            ...base,
            description: notes.length ? `${base.description} ${notes.join(' ')}` : base.description,
            goals: [...new Set(goals)]
        };
    }

    /**
     * Get character motivation explanation
     */
    getCharacterMotivation(npcId) {
        const npc = this.gameState.npcManager?.getNPC?.(npcId);
        if (!npc) return null;

        const relationship = this.gameState.npcManager?.getRelationship?.(npcId) || 0;

        const motivations = {
            'alex_rivera': {
                low: 'Alex is your friend from college. They\'re trying to make it in the startup world, but it\'s tough. They value friendship and loyalty.',
                medium: 'Alex has been through ups and downs. They appreciate your support and want to help you succeed too. They believe in building things together.',
                high: 'Alex sees you as a true partner. They\'ve shared their dreams and fears with you. Your friendship means everything to them.'
            },
            'professor_higgins': {
                low: 'Professor Higgins is your mentor. He\'s dedicated to education and wants to see his students succeed. He believes knowledge should be shared.',
                medium: 'The Professor has taken a special interest in your growth. He sees potential in you and wants to guide you on the right path.',
                high: 'Professor Higgins considers you one of his best students. He\'s proud of your progress and wants to help you achieve your full potential.'
            },
            'emma_bloom': {
                low: 'Emma works at the library. She\'s quiet but passionate about learning. She loves helping people discover new knowledge.',
                medium: 'Emma has opened up to you. She shares your love of learning and enjoys your conversations about data science and technology.',
                high: 'Emma considers you a close friend. She trusts you with her thoughts and dreams. Your relationship has grown beyond casual acquaintance.'
            }
        };

        const npcMotivation = motivations[npcId];

        // If no hardcoded motivation exists, generate a generic fallback based on NPC type and personality
        if (!npcMotivation) {
            return this.generateFallbackMotivation(npc, relationship);
        }

        return npcMotivation[TIERS[clarityRelationshipTier(Number(relationship))]];
    }

    /**
     * Generate a fallback motivation for NPCs without hardcoded entries
     * Uses NPC type and personality to create contextual motivation text
     */
    generateFallbackMotivation(npc, relationship) {
        const name = npc.name;
        const type = npc.type || 'acquaintance';
        const personality = npc.personality || 'neutral';
        const title = npc.title || 'someone';

        // Generate motivation based on NPC type and relationship level
        const tier = clarityRelationshipTier(Number(relationship));
        if (tier === 0) {
            // Low relationship - they're just an acquaintance
            return this.generateLowMotivation(name, type, personality, title);
        } else if (tier === 1) {
            // Medium relationship - they're warming up to you
            return this.generateMediumMotivation(name, type, personality, title);
        } else {
            // High relationship - they consider you important
            return this.generateHighMotivation(name, type, personality, title);
        }
    }

    /**
     * Generate low relationship motivation
     */
    generateLowMotivation(name, type, personality, title) {
        const typeTexts = {
            mentor: `${name} is your mentor. They're dedicated to helping people grow and believe in sharing knowledge with those who seek it.`,
            business: `${name} is a business professional. They're focused on career success and value reliable partners in their work.`,
            investor: `${name} is an investor. They're always looking for promising opportunities and talented individuals to work with.`,
            shopkeeper: `${name} runs their shop with dedication. They value friendly customers and enjoy the day-to-day interactions with people in the community.`,
            friend: `${name} is someone you've met. They seem approachable and friendly, always open to new connections and conversations.`,
            rival: `${name} is a competitor in your field. They're driven by ambition and the challenge of being the best.`,
            criminal: `${name} operates in the shadows. They're mysterious and careful about who they trust with their business.`,
            romance: `${name} is someone who caught your attention. They're living their own life and pursuing their own interests.`,
            authority: `${name} works in an official capacity. They're dedicated to their responsibilities and maintaining order.`
        };

        return typeTexts[type] || `${name} is a ${title}. You've just met them and don't know much about what drives them yet.`;
    }

    /**
     * Generate medium relationship motivation
     */
    generateMediumMotivation(name, type, personality, title) {
        const typeTexts = {
            mentor: `${name} has taken an interest in your development. They see potential in you and want to guide you toward success. They appreciate your willingness to learn.`,
            business: `${name} sees you as a reliable professional. You've demonstrated competence, and they're interested in finding ways to work together.`,
            investor: `${name} is watching your progress with interest. They're starting to see the potential in what you're building.`,
            shopkeeper: `${name} has become more than just a shopkeeper to you. They enjoy your visits and conversations, and appreciate your patronage.`,
            friend: `${name} has warmed up to you. You've shared some good times together, and they're starting to trust you more.`,
            rival: `${name} respects your skills and dedication. The competition brings out the best in both of you, and they see you as a worthy challenger.`,
            criminal: `${name} is becoming more comfortable with you. They're starting to trust you with information and opportunities.`,
            romance: `${name} has shown genuine interest in you. You've had some meaningful moments together, and there's a growing connection between you.`,
            authority: `${name} has come to know you through your interactions. They respect your attempts to follow proper procedures and conduct.`
        };

        return typeTexts[type] || `${name} is warming up to you. They're starting to see you as more than just a casual acquaintance.`;
    }

    /**
     * Generate high relationship motivation
     */
    generateHighMotivation(name, type, personality, title) {
        const typeTexts = {
            mentor: `${name} considers you a standout student. They're proud of your progress and deeply invested in your continued growth and success.`,
            business: `${name} values you highly as a partner. They trust your judgment and are excited about the opportunities you'll create together.`,
            investor: `${name} believes in you and what you're building. They're ready to back you financially and open doors for you in the industry.`,
            shopkeeper: `${name} considers you a true friend. You've become one of their favorite people to see, and they go out of their way to help you.`,
            friend: `${name} sees you as a close friend. They trust you completely and want to support you in all your endeavors.`,
            rival: `${name} respects you deeply as an equal. You bring out the best in each other, and there's a strong mutual appreciation beneath the competition.`,
            criminal: `${name} trusts you completely. You've proven yourself reliable, and they're willing to share their most valuable opportunities with you.`,
            romance: `${name} has grown deeply attached to you. You mean a lot to them, and they see a real future with you.`,
            authority: `${name} has come to respect and appreciate you. They see you as a responsible and trustworthy person in your dealings with them.`
        };

        return typeTexts[type] || `${name} considers you important in their life. You have a strong connection, and they value your presence and friendship.`;
    }

    /**
     * Get background for a decision
     */
    getDecisionBackground(decisionId, context) {
        const backgrounds = {
            'first_job_offer': 'You\'ve been struggling to make ends meet. This job offer comes at a critical time. The money would solve your immediate problems, but you\'re not sure about the company\'s ethics.',
            'whistleblower': 'You\'ve discovered something that doesn\'t sit right with you. Your career is on the line, but so is your conscience. What kind of person do you want to be?',
            'criminal_opportunity': 'Someone has made you an offer that would change your financial situation dramatically. But it\'s clearly illegal. The temptation is strong, but so are the risks.',
            // The rest of the decisions StorylineManager can surface (#1532)
            'hire_friend': 'Your workload is growing and you need help. An old friend needs a break, but a stranger has the stronger resume. Loyalty and competence pull in different directions.',
            'startup_investment': 'You finally have some cash in reserve, and a founder with a big pitch wants a piece of it. It could be visionary or it could be vaporware.',
            'model_audit': 'The model that made your name has been quietly discriminating, and an audit proves it. You are the one who decides whether the world finds out.',
            'sell_company': 'Everything you built has caught the eye of a tech giant. Their offer would set you up for life, but your company as you know it would disappear.'
        };

        return backgrounds[decisionId] || 'You face an important decision that will shape your future.';
    }

    /**
     * Get explanation of consequences
     */
    getConsequenceExplanation(decision) {
        const explanations = [];
        
        Object.entries(decision.choices || {}).forEach(([choiceId, choice]) => {
            const cons = choice.consequences || {};
            let explanation = `${choiceId}: `;
            
            if (cons.ethics !== undefined) {
                explanation += `Ethics ${cons.ethics > 0 ? '+' : ''}${cons.ethics}. `;
            }
            if (cons.money !== undefined) {
                // Keep the sign for losses: "Money -$500", not "Money $500"
                explanation += `Money ${cons.money > 0 ? '+' : cons.money < 0 ? '-' : ''}$${Math.abs(cons.money)}. `;
            }
            if (cons.reputation !== undefined) {
                explanation += `Reputation ${cons.reputation > 0 ? '+' : ''}${cons.reputation}. `;
            }
            if (cons.risk) {
                explanation += `Risk: ${cons.risk}. `;
            }

            explanations.push({
                choice: choiceId,
                explanation: explanation.trim(),
                message: choice.message
            });
        });

        return explanations;
    }

    /**
     * Get decision recommendation (non-binding)
     */
    getDecisionRecommendation(decision, context) {
        // Non-binding: point out which choice fits the player's current
        // motivation and themes, using this decision's real consequences (#1531)
        const fallback = 'Consider how this decision aligns with your goals and values. Every choice shapes your story.';
        const choices = Object.entries(decision?.choices || {});
        if (choices.length === 0) return fallback;
        const ctx = context || this.getNarrativeContext();
        const themes = ctx.themes || [];
        const motivation = ctx.motivation || 'survival';

        const [focus, label] = [
            ['ethics', 'your principles'],
            ['money', 'the path you\'re already on'],
            ['money', 'your finances'],
            ['reputation', 'your standing'],
        ][clarityRecommendationFocus(themes.includes('integrity'), themes.includes('corruption'),
            motivation === 'survival' || motivation === 'stability')];

        const value = ([, c]) => Number(c?.consequences?.[focus]) || 0;
        const [bestId] = choices[clarityBestChoice(choices.map(value))];
        const name = bestId.replace(/_/g, ' ');
        const riskiest = choices.find(([, c]) => c?.consequences?.risk);
        const risk = riskiest ? ` "${riskiest[0].replace(/_/g, ' ')}" carries risk: ${riskiest[1].consequences.risk}.` : '';
        return `Thinking about ${label}, "${name}" fits best.${risk} It's your call. Every choice shapes your story.`;
    }

    /**
     * Get tutorial explanation for new players
     */
    getTutorialExplanation() {
        return {
            title: 'Welcome to Data City',
            sections: [
                {
                    title: 'Your Goal',
                    content: 'Build your career from Data Entry Clerk to Chief Data Officer. Complete tasks, build relationships, make decisions, and shape your story.'
                },
                {
                    title: 'How to Play',
                    content: 'Navigate the city, talk to NPCs, complete tasks, and make choices. Time passes as you take actions. Manage your money, energy, and reputation.'
                },
                {
                    title: 'Key Systems',
                    content: 'Tasks earn money and reputation. Relationships unlock new opportunities. Decisions have consequences. Your ethics affect your story path.'
                },
                {
                    title: 'Story Clarity',
                    content: 'Check the story panel to understand your current situation, goals, and story context. The narrative adapts to your choices.'
                }
            ]
        };
    }

    /**
     * Get economy state
     */
    getEconomyState() {
        const money = this.gameState.money || 0;
        return ECONOMY_STATES[clarityWealthBand(Number(money))];
    }

    /**
     * Get social state
     */
    getSocialState() {
        const npcManager = this.gameState.npcManager;
        if (!npcManager) return 'No connections yet';

        const metNPCs = npcManager.getMetNPCs?.() || [];
        const highRelationships = metNPCs.filter(npc => {
            const rel = npcManager.getRelationship?.(npc.id) || 0;
            return clarityCloseRelationship(Number(rel));
        });

        return ['Building connections', 'A few close friends', 'Well-connected'][claritySocialBand(highRelationships.length)];
    }
}


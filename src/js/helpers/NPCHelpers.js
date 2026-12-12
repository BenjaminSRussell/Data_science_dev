/**
 * NPCHelpers.js
 * Helper functions for NPC interactions, dialogues, and relationships
 * Cleanup: Uses centralized utilities
 */

import { getTextIcon } from '../utils/IconMapper.js';
import { getNPCImage, getNPCFallback } from '../utils/NPCImageMapper.js';
import { DialogueUI } from '../ui/DialogueUI.js';
import { DOMUtils } from '../utils/DOMUtils.js';
import { logger } from '../utils/Logger.js';
import { GIFT_COSTS } from '../game/NPCManager.js';
import { RELATIONSHIP } from '../game/RealisticDialogueSystem.js';
import { npcDialogueLoader } from '../game/dialogue/NPCDialogueLoader.js';
import { npcRoundGiftGain } from '../wasm/core.js';

/**
 * Handle visiting an NPC (opens clean dialogue interface)
 */
export function handleVisitNPC(game, npcId) {
    const npcManager = game.gameState?.npcManager;
    const npc = npcManager?.getNPC(npcId);
    if (!npc) {
        // Don't fail silently (#1119)
        logger.warn(`handleVisitNPC: NPC "${npcId}" not found`);
        game.showToast?.("That person isn't around right now.", 'warning');
        return;
    }

    // Visiting counts as meeting them (relationships screen, first-NPC beat) (#1465)
    npcManager.registerVisit?.(npcId);

    // Use new DialogueUI for clean, responsive dialogue
    if (!game.dialogueUI) {
        game.dialogueUI = new DialogueUI(game);
    }

    const relationshipLevel = game.gameState.npcManager.getRelationship?.(npcId) || 0;
    // Refresh the relationships screen when the conversation closes so the
    // bars/tiers reflect what just happened (#1122)
    game.dialogueUI.setOnClose?.(() => {
        if (game.screenManager?.isScreenActive?.('screen-relationships')) {
            updateRelationshipsScreen(game);
        }
    });
    game.dialogueUI.open(npc, relationshipLevel);
}

function getNPCActionsContainer() {
    return document.querySelector(
        '#npc-modal .npc-modal-actions, #npc-modal .npc-actions, .dialogue-container .dialogue-choices'
    );
}

/**
 * Render the current conversation choices as buttons in the NPC modal
 */
export function renderNPCChoices(game, choices = []) {
    const actionsDiv = getNPCActionsContainer();
    if (!actionsDiv) {
        logger.warn('NPC actions container not found');
        return;
    }
    actionsDiv.textContent = '';

    choices.forEach((choice, index) => {
        const btn = document.createElement('button');
        btn.className = 'btn-cartoon btn-sm';
        btn.textContent = choice.text;
        // Relationship-gated choices are shown locked, not hidden (#1581)
        if (choice.locked) {
            const need = choice.conditions?.relationship;
            if (need) btn.textContent += ` (relationship ${need})`;
            btn.disabled = true;
            btn.classList.add('locked');
            btn.title = need ? `Needs relationship ${need}` : 'Not available yet';
            actionsDiv.appendChild(btn);
            return;
        }
        btn.onclick = () => {
            // Disable every button so a choice can't be applied twice
            actionsDiv.querySelectorAll('button').forEach(b => { b.disabled = true; });
            game.gameState.npcManager.makeChoice(index);
        };
        actionsDiv.appendChild(btn);
    });
}

// Shop gift id -> the action keys NPC dialogue files use for it (#1307)
const GIFT_ACTION_ALIASES = {
    wine: ['fine_wine'],
    books: ['legal_books', 'research_papers', 'notebooks'],
    tech_gadgets: ['tech', 'keyboard']
};

/**
 * The NPC's own hand-written reaction to this gift from its dialogue file
 * (`actions.gift_<id>`), or null when it has none (#1307).
 */
export function giftReactionLine(dialogue, giftId) {
    const actions = dialogue?.actions;
    if (!actions || !giftId) return null;
    for (const key of [giftId, ...(GIFT_ACTION_ALIASES[giftId] || [])]) {
        const line = actions[`gift_${key}`];
        if (typeof line === 'string' && line.trim()) return line;
    }
    return null;
}

/**
 * The NPC's reaction to this gift. Prefers RelationshipDialogueSystem
 * .getActionResponse so authored `actions.gift_*` lines are actually read
 * in play (#2318); falls back to the dialogue file when that system is absent.
 */
export async function loadGiftReaction(game, npcId, giftId) {
    const rds = game?.relationshipDialogueSystem || game?.gameState?.relationshipDialogueSystem;
    if (rds?.getActionResponse) {
        for (const key of [giftId, ...(GIFT_ACTION_ALIASES[giftId] || [])]) {
            const line = await rds.getActionResponse(npcId, `gift_${key}`);
            if (typeof line === 'string' && line.trim()) return line;
        }
        return null;
    }
    const dialogue = await npcDialogueLoader.loadNPCDialogue(npcId);
    return giftReactionLine(dialogue, giftId);
}

/**
 * Handle giving a gift to an NPC
 */
export function handleNPCGift(game, npcId, giftId = 'coffee') {
    // The player picks the gift; coffee is only the default (#1118)
    const result = game.gameState.npcManager?.giveGift(npcId, giftId);
    if (!result) {
        game.showToast?.('Unable to give gift right now.', 'error');
        return;
    }
    if (!result.success) {
        game.showToast?.(result.message || 'Unable to give gift right now.', 'warning');
        return;
    }
    // Fresh lookups: the dialogue area can be re-rendered, so DOMUtils'
    // selector cache could hand back a detached node
    const dialogueArea = () => (typeof document !== 'undefined' ? document.getElementById('npc-dialogue-area') : null);
    let generic = result.liked ? "Wow! I love this! Thanks!" : "Oh... thanks, I guess.";
    const realistic = game.gameState?.realisticDialogueSystem;
    if (realistic?.generateEmotionalResponse) {
        const npc = game.gameState.npcManager?.getNPC?.(npcId);
        const rel = Number(game.gameState.npcManager?.getRelationship?.(npcId)) || 0;
        // A gift they like is a warm reaction even when you just met
        const spokenRel = result.liked ? Math.max(rel, RELATIONSHIP.WARM + 1) : rel;
        const line = realistic.generateEmotionalResponse('help', npc, spokenRel);
        if (line) generic = line;
    }
    DOMUtils.updateElement(dialogueArea(), {
        textContent: generic
    });
    // Swap in the NPC's own line for this gift once its dialogue file loads (#1307, #2318)
    const reactionReady = Promise.resolve(loadGiftReaction(game, npcId, giftId))
        .then(line => {
            if (line) DOMUtils.updateElement(dialogueArea(), { textContent: line });
            return line;
        })
        .catch(() => null);
    const gain = npcRoundGiftGain(result.relationshipGain || 0);
    const reaction = result.liked ? 'loved it' : 'accepted it';
    game.showToast?.(`Gift given (-$${result.cost}): they ${reaction}. Relationship ${gain >= 0 ? '+' : ''}${gain}`, result.liked ? 'success' : 'info');
    game.uiUpdater?.updateAllUI?.();
    if (game.screenManager?.isScreenActive?.('screen-relationships')) {
        updateRelationshipsScreen(game);
    }
    return reactionReady;
}

/**
 * Build the gift picker for a relationships card: a select of gifts with
 * prices and a Give button. This is the live entry point to giveGift() (#1304).
 */
function createGiftControls(game, npc) {
    const wrap = document.createElement('div');
    wrap.className = 'npc-gift-controls';
    wrap.style.cssText = 'display:flex;gap:4px;margin-top:6px;';
    // Clicks inside the picker must not open the conversation
    ['click', 'keydown'].forEach(evt => wrap.addEventListener(evt, e => e.stopPropagation()));

    const select = document.createElement('select');
    select.className = 'npc-gift-select';
    select.setAttribute('aria-label', `Gift for ${npc.name}`);
    Object.entries(GIFT_COSTS).forEach(([id, cost]) => {
        const opt = document.createElement('option');
        opt.value = id;
        opt.textContent = `${id.replace(/_/g, ' ')} ($${cost})`;
        select.appendChild(opt);
    });

    const btn = document.createElement('button');
    btn.className = 'btn-cartoon btn-sm npc-gift-btn';
    btn.textContent = 'Give gift';
    btn.addEventListener('click', () => handleNPCGift(game, npc.id, select.value));

    wrap.appendChild(select);
    wrap.appendChild(btn);
    return wrap;
}

/**
 * Update the relationships screen
 */
export function updateRelationshipsScreen(game) {
    const npcManager = game.npcManager || game.gameState?.npcManager;


    if (!npcManager) {
        console.warn('No NPC manager found for relationships screen');
        return;
    }

    const npcs = npcManager?.getMetNPCs() || [];

    const grid = document.getElementById('npc-grid');


    if (!grid) {
        console.error('NPC grid element not found!');
        return;
    }

    grid.textContent = '';

    if (npcs.length === 0) {
        grid.appendChild(DOMUtils.createElement('p', {
            className: 'npc-grid-empty',
            textContent: 'No contacts yet. Visit locations around the city to meet people.'
        }));
        return;
    }

    const cards = npcs.map(npc => {
        const card = document.createElement('div');
        card.className = 'npc-card';
        card.dataset.npc = npc.id;

        const textIcon = getTextIcon(npc.icon || getNPCFallback(npc));
        // Ensure NPC has image
        const npcImage = getNPCImage(npc);
        const fallbackIcon = getNPCFallback(npc);

        const avatarImg = DOMUtils.createElement('img', {
            attributes: {
                src: npcImage,
                alt: npc.name
            },
            className: 'npc-avatar-image',
            style: { objectPosition: 'center center' },
            listeners: {
                error: function () {
                    this.style.display = 'none';
                    if (this.nextElementSibling) {
                        this.nextElementSibling.style.display = 'flex';
                    }
                }
            }
        });

        const avatarText = DOMUtils.createElement('div', {
            className: 'npc-avatar-text',
            // Prefer per-NPC mapped icon (textIcon); fall back to generic
            innerHTML: textIcon || getTextIcon(fallbackIcon),
            style: { display: 'none' }
        });

        const avatar = DOMUtils.createContainer({ className: 'npc-avatar' }, avatarImg, avatarText);
        const info = DOMUtils.createContainer(
            { className: 'npc-info' },
            DOMUtils.createContainer({ className: 'npc-name' }, npc.name),
            DOMUtils.createContainer({ className: 'npc-title' }, npc.title)
        );
        const relationshipBar = DOMUtils.createContainer(
            { className: 'relationship-bar' },
            DOMUtils.createElement('div', {
                className: 'relationship-fill',
                style: { width: `${Math.max(0, Math.min(100, Number(npc.relationship) || 0))}%` }
            })
        );
        const tier = DOMUtils.createContainer({ className: 'relationship-tier' }, npc.tier?.label ?? '');

        card.appendChild(avatar);
        card.appendChild(info);
        card.appendChild(relationshipBar);
        card.appendChild(tier);
        card.appendChild(createGiftControls(game, npc));

        // Keyboard accessible like a button (#1123)
        card.setAttribute('role', 'button');
        card.setAttribute('tabindex', '0');
        card.setAttribute('aria-label', `Visit ${npc.name}`);
        card.addEventListener('click', () => {
            handleVisitNPC(game, npc.id);
        });
        card.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
                e.preventDefault();
                handleVisitNPC(game, npc.id);
            }
        });

        return card;
    });

    grid.appendChild(DOMUtils.batch(cards));
}

/**
 * Interact with an NPC (alias for handleVisitNPC)
 */
export function interactWithNPC(game, npcId) {
    handleVisitNPC(game, npcId);
}




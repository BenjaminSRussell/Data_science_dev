/**
 * DialogueUI.js
 * Clean dialogue interface using dialogue trees
 * Phase 2: Now uses Lit component (DialogueComponent) with fallback
 */

import { dialogueTreeSystem } from '../game/dialogue/DialogueTreeSystem.js';
import { STATS } from '../game/CharacterStats.js';
import { conversationSituation, SOCIAL_REACTION_ACTIONS } from '../game/RealisticDialogueSystem.js';
import { getNPCImage } from '../utils/NPCImageMapper.js';
// Side-effect import: registers <dialogue-component> before createContainer (#2240)
import './components/DialogueComponent.js';

// Items a dialogue node can hand over (effects.item) (#47)
const DIALOGUE_XP_ALIASES = { python: 'analytics', statistics: 'intelligence', sql: 'analytics' };

export const DIALOGUE_ITEMS = {
    gift: { name: 'a small gift', money: 100 }
};

export class DialogueUI {
    constructor(game) {
        this.game = game;
        this.container = null;
        this.litComponent = null;
        this.isOpen = false;
        this.currentNPC = null;
        this.currentTree = null;
        this.currentNode = null;
        this.onClose = null;

        this.createContainer();

        // Escape closes an open conversation, like the other overlays (#1160)
        this.handleKeydown = (e) => {
            if (e.key !== 'Escape' || !this.isOpen) return;
            e.preventDefault();
            e.stopPropagation();
            this.close();
        };
        if (typeof document !== 'undefined') {
            document.addEventListener('keydown', this.handleKeydown);
        }
    }

    /** Remove the document-level key listener */
    destroy() {
        if (typeof document !== 'undefined' && this.handleKeydown) {
            document.removeEventListener('keydown', this.handleKeydown);
        }
    }

    /**
     * Create the dialogue container element
     * Phase 2: Uses Lit component if available
     */
    createContainer() {
        // Try to use Lit component first
        try {
            if (customElements.get('dialogue-component')) {
                let container = document.getElementById('dialogue-ui-container');
                if (!container) {
                    container = document.createElement('div');
                    container.id = 'dialogue-ui-container';
                    document.body.appendChild(container);
                }

                this.litComponent = document.createElement('dialogue-component');
                this.litComponent.addEventListener('dialogue-choice', (e) => {
                    this.handleChoice(e.detail.choice.id);
                });
                this.litComponent.addEventListener('dialogue-close', () => {
                    this.close();
                });
                container.appendChild(this.litComponent);
                return;
            }
        } catch (err) {
            console.warn('Lit component not available, using fallback:', err);
        }

        // Fallback to DOM method
        if (document.getElementById('dialogue-ui')) {
            this.container = document.getElementById('dialogue-ui');
            return;
        }

        this.container = document.createElement('div');
        this.container.id = 'dialogue-ui';
        this.container.className = 'dialogue-container';
        this.container.innerHTML = `
            <div class="dialogue-box">
                <div class="dialogue-header">
                    <div class="char-avatar" id="dialogue-avatar">
                        <span class="char-avatar-initial" id="dialogue-avatar-initial">?</span>
                    </div>
                    <div class="dialogue-npc-info">
                        <div class="dialogue-npc-name" id="dialogue-npc-name">Unknown</div>
                        <div class="dialogue-npc-title" id="dialogue-npc-title">???</div>
                    </div>
                    <button class="dialogue-close" id="dialogue-close" aria-label="Close">×</button>
                </div>
                <div class="dialogue-body">
                    <div class="dialogue-text" id="dialogue-text">...</div>
                </div>
                <div class="dialogue-choices" id="dialogue-choices"></div>
            </div>
        `;

        const style = document.createElement('style');
        style.textContent = `
            .dialogue-close {
                background: rgba(255, 255, 255, 0.1);
                border: none;
                color: rgba(255, 255, 255, 0.6);
                font-size: 1.5rem;
                width: 40px;
                height: 40px;
                border-radius: 50%;
                cursor: pointer;
                transition: all 0.2s ease;
            }
            .dialogue-close:hover {
                background: rgba(239, 68, 68, 0.3);
                color: #ef4444;
            }
            .dialogue-close:focus-visible {
                outline: 2px solid #60a5fa;
                outline-offset: 2px;
            }
            .dialogue-choice:focus-visible {
                outline: 2px solid #60a5fa;
                outline-offset: 2px;
            }
        `;
        document.head.appendChild(style);

        document.body.appendChild(this.container);

        this.container.querySelector('#dialogue-close').addEventListener('click', () => {
            this.close();
        });
    }

    /** RealisticDialogueSystem, when the game actually constructed one. */
    realisticDialogue() {
        return this.game?.gameState?.realisticDialogueSystem || this.game?.realisticDialogueSystem || null;
    }

    talkRelationship() {
        const fromManager = this.game?.gameState?.npcManager?.getRelationship?.(this.currentNPC?.id);
        if (Number.isFinite(fromManager)) return fromManager;
        return Number(this._talkRelationship) || 0;
    }

    /**
     * Line the player hears. The tree node is not rewritten: it is cached and
     * its text is asserted. Root greetings and synthesized social reactions
     * come from RealisticDialogueSystem so those pools are actually spoken (#2272).
     */
    spokenText(node) {
        const sys = this.realisticDialogue();
        if (!sys || !node || !this.currentNPC) return node?.text;
        const relationship = this.talkRelationship();
        if (node.id === 'root') {
            const state = this.game?.gameState?.relationshipEmotionSystem?.getRelationshipState?.(this.currentNPC.id);
            const situation = conversationSituation(this.currentNPC, relationship, state);
            return sys.generateRelationshipDialogue(this.currentNPC, relationship, situation) || node.text;
        }
        const action = node.synthesized ? SOCIAL_REACTION_ACTIONS[node.id] : null;
        if (action) {
            return sys.generateEmotionalResponse(action, this.currentNPC, relationship) || node.text;
        }
        return node.text;
    }

    /** View copy so Lit can show the spoken line without mutating the cached node. */
    displayNode(node) {
        const text = this.spokenText(node);
        if (!node || text === node.text) return node;
        return { ...node, text };
    }

    /** Goodbye is closed by this UI before any goodbye node can render. */
    speakFarewell() {
        const sys = this.realisticDialogue();
        const npc = this.currentNPC;
        if (!sys || !npc) return;
        const line = sys.generateDialogue({
            speaker: npc.name,
            emotion: 'neutral',
            relationship: this.talkRelationship(),
            situation: 'goodbye',
            personality: npc.personality || 'friendly'
        });
        if (line) this.game?.showToast?.(`${npc.name}: "${line}"`, 'info');
    }

    /**
     * Open dialogue with an NPC
     * Phase 2: Uses Lit component if available
     */
    open(npc, relationshipLevel = 0) {
        if (!npc) return;

        this.currentNPC = npc;

        // Build dialogue tree for this NPC
        const relLevel = relationshipLevel || this.game?.gameState?.npcManager?.getRelationship?.(npc.id) || 0;
        this._talkRelationship = relLevel;
        const treeSystem = this.game?.gameState?.dialogueTreeSystem || this.game?.dialogueTreeSystem || dialogueTreeSystem;
        // getTree() returns null for NPCs without dialogue data; fall back to
        // a simple greeting tree in that case too.
        // Story phases advance through per-NPC flags, so pass them along
        const npcManager = this.game?.gameState?.npcManager;
        const flags = npcManager?.getNPCFlags?.(npc.id) || null;
        // Real first-meeting state, not "relationship under 10" (#1609)
        const options = Array.isArray(npcManager?.metNPCs)
            ? { isFirstMeeting: !npcManager.metNPCs.includes(npc.id) }
            : null;
        const args = [npc.id, relLevel];
        if (flags || options) args.push(flags);
        if (options) args.push(options);
        this.currentTree = treeSystem?.getTree?.(...args) || null;
        if (!this.currentTree) {
            // Fallback: create simple tree
            this.currentTree = {
                getRootNode: () => ({
                    id: 'root',
                    text: `Hello, I'm ${npc.name}. How can I help you?`,
                    choices: [{ id: 'close', text: 'Goodbye' }]
                }),
                getNode: (id) => this.currentTree.getRootNode()
            };
        }
        this.currentNode = this.currentTree.getRootNode();
        // Each node's effects apply once per conversation; the greeting's apply on open
        this._appliedNodes = new Set(['root']);
        if (this.currentNode?.effects) this.applyEffects(this.currentNode.effects);

        // Use Lit component if available
        if (this.litComponent) {
            this.litComponent.open(npc, this.displayNode(this.currentNode));
            this.isOpen = true;
            return;
        }

        // Fallback to DOM method
        const avatar = this.container?.querySelector('#dialogue-avatar');
        const initial = this.container?.querySelector('#dialogue-avatar-initial');

        if (avatar && initial) {
            const personality = npc.personality || 'friendly';
            avatar.setAttribute('data-personality', personality);
            initial.textContent = npc.name?.[0]?.toUpperCase() || '?';
            // NPC portrait, with the initial as a fallback (#1158)
            let portrait = null;
            try { portrait = getNPCImage(npc); } catch { portrait = null; }
            avatar.querySelector('img.dialogue-portrait')?.remove();
            if (portrait) {
                const img = document.createElement('img');
                img.className = 'dialogue-portrait';
                img.src = portrait;
                img.alt = '';
                img.addEventListener('error', () => { img.remove(); initial.hidden = false; });
                initial.hidden = true;
                avatar.appendChild(img);
            } else {
                initial.hidden = false;
            }
        }

        // Update NPC info
        if (this.container) {
            const nameEl = this.container.querySelector('#dialogue-npc-name');
            const titleEl = this.container.querySelector('#dialogue-npc-title');
            if (nameEl) nameEl.textContent = npc.name || 'Unknown';
            if (titleEl) titleEl.textContent = npc.title || npc.type || '???';
        }

        // Show root node
        this.showNode(this.currentNode);

        // Show container
        if (this.container) {
            this.container.classList.add('active');
        }
        this.isOpen = true;

        // Focus first choice on initial open for keyboard navigation
        if (this.container) {
            setTimeout(() => {
                const firstChoice = this.container.querySelector('.dialogue-choice');
                if (firstChoice) {
                    firstChoice.focus();
                }
            }, 0);
        }
    }

    /**
     * Show a dialogue node
     * Phase 2: Uses Lit component if available
     */
    showNode(node) {
        if (!node) return;

        this.currentNode = node;

        // Use Lit component if available
        // One roll: displayNode calls spokenText, and random greetings must not be drawn twice
        const view = this.displayNode(node);
        if (this.litComponent) {
            this.litComponent.showNode(view);
            return;
        }

        // Fallback to DOM method
        // Type out text
        this.typeText(view?.text);

        // Show choices
        if (node.choices && node.choices.length > 0) {
            this.showChoices(node.choices);
        } else {
            // No choices - show continue or close
            this.showChoices([
                { id: 'continue', text: 'Continue' },
                { id: 'close', text: 'Goodbye' }
            ]);
        }
    }

    /**
     * Type out text with animation
     */
    typeText(text, speed = 30) {
        const textEl = this.container.querySelector('#dialogue-text');
        if (this._typeTimer) {
            clearTimeout(this._typeTimer);
            this._typeTimer = null;
        }
        const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (reduce) {
            textEl.textContent = text;
            textEl.classList.remove('typing');
            return;
        }
        textEl.textContent = '';
        textEl.classList.add('typing');

        let i = 0;
        const type = () => {
            if (i < text.length) {
                textEl.textContent += text[i];
                i++;
                this._typeTimer = setTimeout(type, speed);
            } else {
                textEl.classList.remove('typing');
                this._typeTimer = null;
            }
        };
        type();
    }

    /**
     * Show dialogue choices
     */
    showChoices(choices) {
        const choicesEl = this.container.querySelector('#dialogue-choices');
        choicesEl.innerHTML = '';

        choices?.forEach((choice, idx) => {
            const btn = document.createElement('button');
            btn.className = 'dialogue-choice';
            btn.type = 'button';
            btn.textContent = choice.text;
            btn.addEventListener('click', () => this.handleChoice(choice.id));
            choicesEl.appendChild(btn);
            if (idx === 0) btn.focus();
        });
    }

    /**
     * Handle player choice
     */
    handleChoice(choiceId) {
        if (choiceId === 'close' || choiceId === 'goodbye') {
            this.speakFarewell();
            this.close();
            return;
        }

        if (choiceId === 'continue') {
            // Try to find next node
            if (this.currentNode.nextNode) {
                const nextNode = this.currentTree.getNode(this.currentNode.nextNode);
                this.showNode(nextNode);
            } else {
                this.close();
            }
            return;
        }

        // Find choice in current node
        const choice = this.currentNode.choices?.find(c => c.id === choiceId);
        if (!choice) return;

        // Find next node (strict lookup so a bad id is handled, not masked) (#1157)
        const nextNodeId = choice.nextNode || choiceId;
        const tree = this.currentTree;
        const nextNode = typeof tree?.hasNode === 'function'
            ? (tree.hasNode(nextNodeId) ? tree.nodes.get(nextNodeId) : null)
            : (tree?.getNode?.(nextNodeId) || null);

        if (!nextNode) {
            console.warn(`[Dialogue] Choice "${choiceId}" has no node; returning to the start of the conversation`);
            this.showNode(this.currentTree.getRootNode());
            return;
        }

        // Apply the effects of the node being ENTERED, once per conversation, so
        // bouncing between nodes can't farm relationship points (#1156)
        if (nextNode.effects && !this._appliedNodes?.has(nextNode.id)) {
            this._appliedNodes = this._appliedNodes || new Set();
            this._appliedNodes.add(nextNode.id);
            this.applyEffects(nextNode.effects);
        }

        this.showNode(nextNode);
    }

    /**
     * Apply dialogue effects
     */
    applyEffects(effects) {
        if (effects.relationship && this.game?.gameState?.npcManager) {
            const currentRel = this.game.gameState.npcManager.getRelationship?.(this.currentNPC.id) || 0;
            this.game.gameState.npcManager.setRelationship?.(
                this.currentNPC.id,
                currentRel + effects.relationship
            );
        }

        if (effects.statBoost && this.game?.gameState?.characterStats) {
            // One level's worth of XP through CharacterStats' own API, so
            // xp bookkeeping and the max-level cap stay consistent (#1161)
            const stats = this.game.gameState.characterStats;
            const id = effects.statBoost;
            if (STATS[id] && typeof stats.addExperience === 'function') {
                const toNext = (stats.getXPForNextLevel?.(id) ?? 100) - (stats.xp?.[id] || 0);
                stats.addExperience(id, Math.max(1, toNext));
            }
        }

        const gameState = this.game?.gameState;
        const stats = gameState?.characterStats;

        // Story choices: remember the chosen option so the next phase can
        // unlock (story phases set effects.flag)
        if (effects.flag && this.currentNPC) {
            const flags = gameState?.npcManager?.getNPCFlags?.(this.currentNPC.id);
            if (flags) flags[effects.flag] = true;
        }

        if (gameState) {
            if (typeof effects.ethics === 'number') stats?.modifyEthics?.(effects.ethics);
            if (typeof effects.reputation === 'number') gameState.reputation = (gameState.reputation || 0) + effects.reputation;
            if (typeof effects.money === 'number') gameState.money = (gameState.money || 0) + effects.money;
        }

        // Stat XP: { intelligence: 5 } or { xp: 'analytics', xpAmount: 5 }
        if (stats && typeof stats.addExperience === 'function') {
            for (const id of Object.keys(STATS)) {
                if (typeof effects[id] === 'number' && effects[id] > 0) stats.addExperience(id, effects[id]);
            }
            if (typeof effects.xp === 'string') {
                const id = DIALOGUE_XP_ALIASES[effects.xp] || effects.xp;
                if (STATS[id]) stats.addExperience(id, effects.xpAmount || 20);
            }
        }

        if (effects.item && this.game?.gameState) {
            // Hand over the item (#47)
            const item = DIALOGUE_ITEMS[effects.item];
            const from = this.currentNPC?.name || 'Someone';
            if (item) {
                if (item.money) this.game.gameState.money = (this.game.gameState.money || 0) + item.money;
                this.game.showToast?.(`${from} gave you ${item.name}${item.money ? ` (+$${item.money})` : ''}!`, 'success');
            } else {
                console.warn(`[Dialogue] Unknown item "${effects.item}"`);
            }
        }
    }

    /**
     * Close dialogue
     * Phase 2: Uses Lit component if available
     */
    close() {
        if (this._typeTimer) { clearTimeout(this._typeTimer); this._typeTimer = null; }
        // Use Lit component if available
        if (this.litComponent) {
            this.litComponent.close();
        } else if (this.container) {
            this.container.classList.remove('active');
        }

        this.isOpen = false;
        this.currentNPC = null;
        this.currentTree = null;
        this.currentNode = null;

        if (this.onClose) {
            this.onClose();
        }
    }

    setOnClose(callback) {
        this.onClose = callback;
    }
}

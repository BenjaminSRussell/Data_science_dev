/**
 * RoommateSystem.js
 * Manages roommate at game start
 * Shared living, rent splitting, interactions
 */

import { relationshipStage } from '../../data/relationshipStages.js';
import { relationshipFeature } from '../settings/GameplaySettings.js';
import { roommateRentSplit } from '../../wasm/core.js';

export class RoommateSystem {
    constructor(gameState) {
        this.gameState = gameState;
        this.roommate = null;
        this.relationship = 30; // Start on friendly terms (RELATIONSHIP_STAGES)
        this.rentSplit = 0.5; // 50/50 split
        this.initializeRoommate();
    }
    
    /**
     * Initialize starting roommate
     */
    initializeRoommate() {
        this.roommate = {
            id: 'roommate_start',
            name: 'Alex',
            personality: 'friendly',
            job: 'Junior Analyst',
            income: 2000,
            rentContribution: 0,
            relationship: 30,
            traits: ['messy', 'social', 'helpful'],
            schedule: {
                morning: 'home',
                afternoon: 'work',
                evening: 'home',
                night: 'out'
            }
        };
    }
    
    /**
     * Single write path for the roommate relationship: clamped to 0-100 (#908)
     * and mirrored onto roommate.relationship so the two copies never diverge (#1718).
     */
    changeRelationship(delta) {
        return this.setRelationship(this.relationship + delta);
    }

    setRelationship(value) {
        const v = Math.max(0, Math.min(100, Number(value) || 0));
        this.relationship = v;
        if (this.roommate) this.roommate.relationship = v;
        return v;
    }

    /**
     * Split rent
     */
    splitRent(totalRent) {
        const total = Math.max(0, Number(totalRent) || 0);
        // Rust: roommateRentSplit (split clamped to 0..1, non-finite gives 50/50)
        const s = roommateRentSplit({ total, rentSplit: Number(this.rentSplit) });
        return {
            player: s.player,
            roommate: s.roommate,
            total
        };
    }

    /**
     * The part of this week's rent the player pays; the roommate covers the
     * rest (recorded as their rentContribution). No roommate = full rent.
     */
    playerRentShare(totalRent) {
        const total = Math.max(0, Number(totalRent) || 0);
        if (!this.roommate) return total;
        const share = roommateRentSplit({ total, rentSplit: Number(this.rentSplit) }).roundedPlayer;
        this.roommate.rentContribution = total - share;
        return share;
    }
    
    /** Social roommate actions respect the social gameplay toggle (#2276). */
    socialBlocked() {
        if (relationshipFeature(this.gameState, 'social')) return null;
        return {
            message: 'Social interactions are turned off in gameplay settings.',
            relationship: this.relationship
        };
    }

    /**
     * Interact with roommate
     */
    interact(action) {
        switch (action) {
            case 'talk':
                return this.talk();
            case 'ask_help':
                return this.askForHelp();
            case 'complain':
                return this.complain();
            case 'hangout':
                return this.hangout();
            default:
                return { message: 'You interact with your roommate' };
        }
    }
    
    /**
     * Talk to roommate
     */
    talk() {
        const blocked = this.socialBlocked();
        if (blocked) return blocked;
        const topics = [
            'How was work today?',
            'Any plans for the weekend?',
            'How is your job going?',
            'Want to grab food together?'
        ];
        
        this.changeRelationship(2);
        
        return {
            message: `You chat with ${this.roommate.name}`,
            relationship: this.relationship,
            topic: topics[Math.floor(Math.random() * topics.length)]
        };
    }
    
    /**
     * Ask roommate for help
     */
    askForHelp() {
        const blocked = this.socialBlocked();
        if (blocked) return blocked;
        if (this.relationship < 40) {
            return { message: `${this.roommate.name} seems hesitant to help` };
        }
        
        this.changeRelationship(3);
        // Help is real: a little study session with your analyst roommate (#1717)
        const xp = this.relationship >= 70 ? 20 : 10;
        this.gameState?.characterStats?.addExperience?.('analytics', xp);
        return {
            message: `${this.roommate.name} agrees to help you (+${xp} analytics XP)`,
            help: true,
            xp
        };
    }
    
    /**
     * Complain about something
     */
    complain() {
        const blocked = this.socialBlocked();
        if (blocked) return blocked;
        this.changeRelationship(-5);
        return {
            message: `${this.roommate.name} seems annoyed`,
            relationship: this.relationship
        };
    }
    
    /**
     * Hang out with roommate
     */
    hangout() {
        const blocked = this.socialBlocked();
        if (blocked) return blocked;
        this.changeRelationship(5);
        // Hanging out actually recharges you; closer friends recharge more (#1717)
        const energy = this.relationship >= 70 ? 15 : 10;
        this.gameState?.timeManager?.restoreEnergy?.(energy);
        return {
            message: `You spend time with ${this.roommate.name} (+${energy} energy)`,
            relationship: this.relationship,
            benefit: 'energy',
            energy
        };
    }
    
    /**
     * Get roommate status
     */
    getStatus() {
        return {
            name: this.roommate.name,
            relationship: this.relationship,
            relationshipLevel: this.getRelationshipLevel(),
            atHome: this.isAtHome()
        };
    }
    
    /**
     * Get relationship level
     */
    getRelationshipLevel() {
        // Same stage scale as NPCManager and the dialogue loader (#916)
        return relationshipStage(this.relationship).tier;
    }
    
    /**
     * Check if roommate is at home
     */
    isAtHome() {
        // Simple check based on time
        const timeSlot = this.gameState.timeManager?.timeSlot || 0;
        const schedule = this.roommate.schedule;
        
        if (timeSlot <= 1) return schedule.morning === 'home';
        if (timeSlot <= 3) return schedule.afternoon === 'home';
        if (timeSlot <= 4) return schedule.evening === 'home';
        return schedule.night === 'home';
    }

    /**
     * Serialize roommate state for saving (#1284)
     */
    toJSON() {
        return {
            roommate: this.roommate ? JSON.parse(JSON.stringify(this.roommate)) : null,
            relationship: this.relationship,
            rentSplit: this.rentSplit
        };
    }

    /**
     * Restore roommate state from a save
     */
    fromJSON(data) {
        if (!data) return;
        if (data.roommate) this.roommate = data.roommate;
        if (typeof data.relationship === 'number') this.setRelationship(data.relationship);
        else if (typeof this.roommate?.relationship === 'number') this.setRelationship(this.roommate.relationship);
        if (typeof data.rentSplit === 'number') this.rentSplit = data.rentSplit;
    }
}

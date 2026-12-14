/**
 * RoomSystem.js
 * Manages rooms within locations
 * Apartment has living room, bedroom, etc.
 * Every location has 1+ rooms
 */

import { tableRooms } from '../../wasm/core.js';

export class RoomSystem {
    constructor(gameState) {
        this.gameState = gameState;
        this.rooms = new Map();
        this.initializeRooms();
    }
    
    /**
     * Initialize all location rooms
     */
    initializeRooms() {
        // Room data lives in Rust: crates/ds-core/src/tables/rooms.rs. The getter builds
        // fresh objects on each call, so every RoomSystem still owns its own rooms.
        for (const room of tableRooms()) {
            this.rooms.set(room.id, room);
        }
    }
    
    /**
     * Get rooms for location
     */
    getLocationRooms(locationId) {
        return Array.from(this.rooms.values()).filter(room => room.location === locationId);
    }
    
    /**
     * Get room by ID
     */
    getRoom(roomId) {
        return this.rooms.get(roomId);
    }
    
    /**
     * Enter room
     */
    enterRoom(roomId) {
        const room = this.getRoom(roomId);
        if (!room) return null;
        
        return {
            room: room,
            features: room.features,
            canInteract: true
        };
    }
}


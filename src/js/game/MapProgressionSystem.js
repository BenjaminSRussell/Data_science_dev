/**
 * MapProgressionSystem.js
 * Different maps for early, mid, and end-game with new characters.
 * Location travel goes through WorldMap.travelTo. switchMap wires that
 * map's locations into the world map and brings companions along.
 */

export class MapProgressionSystem {
    constructor(gameState) {
        this.gameState = gameState;
        this.currentMap = 'early_game';
        this.unlockedMaps = ['early_game'];
        this.followingNPCs = [];
        this.mapData = this.initializeMaps();
    }

    /**
     * Initialize all maps
     */
    initializeMaps() {
        return {
            early_game: {
                id: 'early_game',
                name: 'Downtown District',
                description: 'Your starting neighborhood. Small apartments, local businesses.',
                phase: 'early',
                locations: [
                    { id: 'home', x: 50, y: 70 },
                    { id: 'coffee_shop', x: 45, y: 55 },
                    { id: 'library', x: 30, y: 40 },
                    { id: 'gym', x: 60, y: 35 }
                ],
                npcs: ['alex_rivera', 'professor_higgins', 'jordan_kim'],
                background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #0f172a 100%)',
                theme: 'urban_starter'
            },
            mid_game: {
                id: 'mid_game',
                name: 'Business District',
                description: 'The corporate heart of the city. Skyscrapers, tech companies, opportunities.',
                phase: 'mid',
                locations: [
                    { id: 'tech_hub', x: 40, y: 50 },
                    { id: 'downtown', x: 50, y: 45 },
                    { id: 'networking_bar', x: 60, y: 40 },
                    { id: 'stock_exchange', x: 35, y: 30 },
                    { id: 'luxury_district', x: 70, y: 25 }
                ],
                npcs: ['mike_johnson', 'lisa_wong', 'david_chen', 'sarah_martinez'],
                background: 'linear-gradient(135deg, #1e293b 0%, #334155 50%, #1e293b 100%)',
                theme: 'corporate',
                unlockRequirement: { days: 30, reputation: 500 }
            },
            end_game: {
                id: 'end_game',
                name: 'Elite District',
                description: 'Where the powerful live and work. Exclusive, expensive, influential.',
                phase: 'endgame',
                locations: [
                    { id: 'executive_tower', x: 50, y: 40 },
                    { id: 'private_club', x: 60, y: 35 },
                    { id: 'research_center', x: 40, y: 30 },
                    { id: 'venture_capital', x: 70, y: 25 },
                    { id: 'mansion_district', x: 30, y: 20 }
                ],
                npcs: ['victoria_sterling', 'sophia_zhang', 'judge_roberts'],
                background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #1e1b4b 100%)',
                theme: 'elite',
                unlockRequirement: { days: 90, reputation: 2000, money: 100000 }
            }
        };
    }

    /**
     * Check if map should unlock
     */
    checkMapUnlocks() {
        if (!this.gameState || !this.mapData) return { unlocked: false };
        
        const days = this.gameState.timeManager?.totalDays || 0;
        const reputation = this.gameState.reputation || 0;
        const money = this.gameState.money || 0;

        // Check mid-game map
        if (!this.unlockedMaps.includes('mid_game') && this.mapData.mid_game?.unlockRequirement) {
            const req = this.mapData.mid_game.unlockRequirement;
            if (days >= (req.days || 0) && reputation >= (req.reputation || 0)) {
                this.unlockMap('mid_game');
                return {
                    unlocked: true,
                    map: 'mid_game',
                    message: 'You\'ve unlocked the Business District! New opportunities await.'
                };
            }
        }

        // Check end-game map
        if (!this.unlockedMaps.includes('end_game') && this.mapData.end_game?.unlockRequirement) {
            const req = this.mapData.end_game.unlockRequirement;
            if (days >= (req.days || 0) && reputation >= (req.reputation || 0) && money >= (req.money || 0)) {
                this.unlockMap('end_game');
                return {
                    unlocked: true,
                    map: 'end_game',
                    message: 'The Elite District opens to you. You\'ve made it to the top.'
                };
            }
        }

        return { unlocked: false };
    }

    /**
     * Unlock a map
     */
    unlockMap(mapId) {
        if (!this.unlockedMaps.includes(mapId)) {
            this.unlockedMaps.push(mapId);
        }
    }

    /**
     * Switch to a different map.
     * When a world map is present, success requires every destination
     * location to be in that map's location set (#2014). With no world
     * map, only the progression pointer changes (#2015).
     */
    switchMap(mapId) {
        if (!this.unlockedMaps.includes(mapId)) {
            return { success: false, message: 'Map not unlocked yet.' };
        }

        const map = this.mapData[mapId];
        if (!map) {
            return { success: false, message: 'Map not found.' };
        }

        const worldMap = this.gameState?.worldMap;
        if (worldMap) {
            const merged = this.updateWorldMapLocations(map);
            if (!merged) {
                return { success: false, message: 'Could not update locations for this map.' };
            }
        }

        this.currentMap = mapId;
        const companions = this._carryCompanions(map);

        return {
            success: true,
            map,
            companions,
            message: `You've arrived in ${map.name}.`
        };
    }

    /**
     * Merge map.locations into gameState.worldMap.
     * Catalog ids already in the set count as merged. New ids are added
     * in WorldMap's location shape. Returns false unless every id is
     * present afterwards.
     */
    updateWorldMapLocations(map) {
        const worldMap = this.gameState?.worldMap;
        if (!worldMap || typeof worldMap !== 'object') return false;
        const locations = map?.locations;
        if (!Array.isArray(locations) || locations.length === 0) return false;

        for (const loc of locations) {
            if (!loc || typeof loc.id !== 'string' || loc.id.length === 0) return false;
            if (typeof worldMap.mergeLocation === 'function') {
                if (!worldMap.mergeLocation(loc)) return false;
            } else if (!this._mergeIntoLocationArray(worldMap, loc)) {
                return false;
            }
        }

        if (typeof worldMap.getLocation === 'function') {
            return locations.every(loc => worldMap.getLocation(loc.id));
        }
        const ids = new Set((Array.isArray(worldMap.locations) ? worldMap.locations : []).map(l => l && l.id));
        return locations.every(loc => ids.has(loc.id));
    }

    /**
     * Plain-object world maps keep a locations array in WorldMap's shape.
     */
    _mergeIntoLocationArray(worldMap, loc) {
        if (!Array.isArray(worldMap.locations)) {
            if (!Object.isExtensible(worldMap)) return false;
            worldMap.locations = [];
        }
        if (worldMap.locations.some(existing => existing && existing.id === loc.id)) return true;
        const x = Number.isFinite(loc.x) ? loc.x : loc.position?.x;
        const y = Number.isFinite(loc.y) ? loc.y : loc.position?.y;
        const name = typeof loc.name === 'string' && loc.name
            ? loc.name
            : loc.id.split('_').filter(Boolean).map(part => part.charAt(0).toUpperCase() + part.slice(1)).join(' ');
        worldMap.locations.push({
            id: loc.id,
            name,
            icon: typeof loc.icon === 'string' ? loc.icon : '',
            description: typeof loc.description === 'string' ? loc.description : '',
            type: typeof loc.type === 'string' ? loc.type : 'district',
            travelTime: Number.isFinite(loc.travelTime) ? loc.travelTime : 1,
            requiresVehicle: loc.requiresVehicle || false,
            unlockRequirement: loc.unlockRequirement ?? null,
            activities: Array.isArray(loc.activities) ? loc.activities : [],
            position: {
                x: Number.isFinite(x) ? x : 0,
                y: Number.isFinite(y) ? y : 0
            },
            background: typeof loc.background === 'string' ? loc.background : ''
        });
        return true;
    }

    /**
     * Carry NPCs whose getNPCsThatFollow().willFollow is true.
     * Placement is stored here so the shared NPC catalog is not mutated.
     */
    _carryCompanions(map) {
        const destination = this.followerDestination(map);
        const coming = [];
        for (const entry of this.getNPCsThatFollow()) {
            if (!entry?.willFollow || !entry.npc) continue;
            coming.push({
                id: entry.npc.id ?? null,
                relationship: entry.relationship,
                mapId: map.id,
                locationId: destination
            });
        }
        this.followingNPCs = coming;
        const worldMap = this.gameState?.worldMap;
        if (worldMap && typeof worldMap === 'object') {
            worldMap.followingNPCs = coming.map(c => ({ ...c }));
        }
        // Place them where the player is so getNPCsAtLocation sees them (#1705)
        this._placeCompanions(coming.map(c => c.id), destination);
        return coming.map(c => c.id);
    }

    /**
     * Place every companion with willFollow at locationId (#1705).
     * Used by WorldMap.travelTo; writes through NPCManager.
     * @returns {string[]} ids that moved
     */
    bringFollowingNPCs(locationId) {
        const moved = [];
        this.getNPCsThatFollow().forEach(entry => {
            if (!entry?.willFollow || !entry.npc?.id) return;
            moved.push(entry.npc.id);
        });
        return this._placeCompanions(moved, locationId);
    }

    /**
     * @returns {string[]} ids that were set to locationId
     */
    _placeCompanions(ids, locationId) {
        if (typeof locationId !== 'string' || !locationId) return [];
        const npcManager = this.gameState?.npcManager;
        if (typeof npcManager?.setNPCLocation !== 'function') return [];
        return ids.filter(id => npcManager.setNPCLocation(id, locationId));
    }

    /**
     * A location on `map` the player can actually meet someone at.
     * Prefer where the player already is, then the first real world location.
     */
    followerDestination(map) {
        const here = this.gameState?.worldMap?.currentLocation || this.gameState?.currentLocation || null;
        const ids = (map?.locations || []).map(loc => loc?.id).filter(id => typeof id === 'string');
        if (here && ids.includes(here)) return here;
        const known = this.gameState?.worldMap?.getLocation
            ? ids.find(id => this.gameState.worldMap.getLocation(id))
            : null;
        if (known) return known;
        // end_game pins are not world-map locations; stay with the player
        if (typeof here === 'string' && here) return here;
        return ids[0] || null;
    }

    /**
     * Get NPCs that can follow player to new map
     */
    getNPCsThatFollow() {
        const npcManager = this.gameState?.npcManager;
        if (!npcManager?.getMetNPCs) return [];

        const metNPCs = npcManager.getMetNPCs() || [];
        const followingNPCs = [];

        metNPCs.forEach(npc => {
            if (!npc?.id) return;
            const raw = npcManager.getRelationship?.(npc.id);
            const relationship = Number.isFinite(Number(raw)) ? Number(raw) : (Number(npc.relationship) || 0);
            const romance = npc.type === 'romance';
            // Romance partners follow at any relationship. The old `> 70`
            // gate ran first, so this clause never saw a partner at 70 or
            // below (#1705). Everyone else follows only above 85.
            const willFollow = relationship > 85 || romance;
            if (relationship > 70 || romance) {
                followingNPCs.push({ npc, relationship, willFollow });
            }
        });

        return followingNPCs;
    }

    /**
     * Get current map data
     */
    getCurrentMap() {
        return this.mapData[this.currentMap];
    }

    /**
     * Get all unlocked maps
     */
    getUnlockedMaps() {
        return this.unlockedMaps.map(id => this.mapData[id]).filter(Boolean);
    }

    /**
     * Serialize for saving
     */
    toJSON() {
        // Only progress is saved; the map catalog is static code data, so
        // later changes to thresholds/content reach existing saves (#2013)
        return {
            currentMap: this.currentMap,
            unlockedMaps: this.unlockedMaps
        };
    }
    
    /**
     * Load from save
     */
    fromJSON(data) {
        if (!data) return;
        // Always rebuild the catalog from code; older saves carried a frozen
        // copy in data.mapData, which is ignored now (#2013)
        this.mapData = this.initializeMaps();
        const known = (id) => typeof id === 'string' && Object.prototype.hasOwnProperty.call(this.mapData, id);
        const unlocked = Array.isArray(data.unlockedMaps) ? [...new Set(data.unlockedMaps.filter(known))] : [];
        if (!unlocked.includes('early_game')) unlocked.unshift('early_game');
        // Being on a map means it was unlocked
        this.currentMap = known(data.currentMap) ? data.currentMap : 'early_game';
        if (!unlocked.includes(this.currentMap)) unlocked.push(this.currentMap);
        this.unlockedMaps = unlocked;
        // Companions are not part of the save; don't keep a previous switch.
        this.followingNPCs = [];
    }
}




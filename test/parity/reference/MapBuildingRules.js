/** Frozen pre-port copy of MapBuildingSystem's centring rule (playtest round 23 parity reference). */
export function referenceBuildingStart(originX, blockWidth, buildingWidth) {
    return originX + Math.floor((blockWidth - buildingWidth) / 2);
}

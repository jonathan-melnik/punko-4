// -------------------------------------------------
// Towers Manager - Handles tower management and updates
// -------------------------------------------------

import { eventBus, events } from "../../eventBus.js";
import { TowerCardIds, CardId } from "../../../config/card-data.js";
import { Tower } from "./Tower.js";
import TowerFactory from "./TowerFactory.js";

export class TowersManager {
    constructor(scene) {
        this.scene = scene;
        this.towers = [];

        eventBus.on(events.cardDragManager.cardUsed, (cardId, pointer) => this.onCardUsed(cardId, pointer));
    }

    onCardUsed(cardId, pointer) {
        if (cardId === CardId.Razor || cardId === CardId.Sniper) {
            return;
        }
        if (TowerCardIds.includes(cardId)) {
            const snapped = this.scene.gridManager.snapToGrid(pointer.worldX, pointer.worldY);

            // Create new tower at snapped position
            const tower = TowerFactory.create(this.scene, cardId);
            tower.setPosition(snapped.x, snapped.y);
            this.scene.towersManager.addTower(tower);
        }
    }

    /**
     * Add a tower to the manager
     * @param {Tower} tower - The tower instance to add
     * @returns {Tower} The added tower
     */
    addTower(tower) {
        this.towers.push(tower);
        return tower;
    }

    /**
     * Remove a tower from the manager (e.g. when destroyed).
     * @param {Tower} tower - The tower instance to remove
     */
    removeTower(tower) {
        const index = this.towers.indexOf(tower);
        if (index !== -1) {
            this.towers.splice(index, 1);
        }
    }

    /**
     * Get all towers
     * @returns {Array} Array of tower instances
     */
    getTowers() {
        return this.towers;
    }

    /**
     * Get the active archer card ID from the player hand (ArcherEvo if present, else Archer).
     * @returns {string|null} CardId.ArcherEvo, CardId.Archer, or null if neither in hand
     */
    getActiveArcherCardId() {
        const hand = this.scene.playerHand;
        if (!hand) {
            return null;
        }
        const cardIds = hand.getActiveCardIds();
        if (cardIds.includes(CardId.ArcherEvo)) {
            return CardId.ArcherEvo;
        }
        if (cardIds.includes(CardId.Archer)) {
            return CardId.Archer;
        }
        return null;
    }

    /**
     * Update all archer towers to use the skin that matches the current hand (evo vs base).
     */
    updateArcherTowerSkins() {
        const activeArcherCardId = this.getActiveArcherCardId();
        const skinName = activeArcherCardId === CardId.ArcherEvo ? "evo" : "base";
        this.towers.forEach(tower => {
            if (typeof tower.updateSkin === "function") {
                tower.updateSkin(skinName);
            }
        });
    }

    /**
     * Update all towers
     * Should be called from scene's update() method
     * @param {number} delta - Time delta in milliseconds
     */
    update(delta) {
        this.towers.forEach(tower => {
            if (tower.isActive) {
                tower.update(delta);
            }
        });
    }

    /**
     * Clear all towers
     */
    clear() {
        this.towers.slice().forEach(tower => tower.destroy && tower.destroy());
        this.towers = [];
    }

    /**
     * Destroy the manager and clean up
     */
    destroy() {
        this.clear();
    }
}

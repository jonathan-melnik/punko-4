import { getCardData, CardId } from "../../../../config/card-data.js";
import { Arrow } from "./Arrow.js";
import { Tower } from "../Tower.js";
import { eventBus, events } from "../../../eventBus.js";
import { EnemyIds } from "../../../../config/enums.js";

class ArcherTower extends Tower {
    constructor(scene, cardId) {
        super(scene, cardId);

        // Resolve effective archer type from player hand (evo if ArcherEvo in hand, else normal)
        const cardIds = scene.playerHand?.getActiveCardIds?.() ?? [];
        const effectiveCardId = cardIds.includes(CardId.ArcherEvo)
            ? CardId.ArcherEvo
            : cardIds.includes(CardId.Archer)
              ? CardId.Archer
              : this.cardId;
        this.cardId = effectiveCardId;

        // Shooting properties
        this.arrows = [];
        this.shootInterval = getCardData(this.cardId)?.shootInterval ?? 500;
        this.shootTimer = 0;
        this.spineOffsetY = -9;
        this.arrowInitOffsetX = 0;
        this.arrowInitOffsetY = -20;

        this.spineObject = this.scene.spineManager.createSpineObject(
            this._x,
            this._y + this.spineYOffset,
            "archer-data",
            "all-atlas",
            "idle",
            true
        );
        this.spineObject.setScale(0.4);
        this.spineObject.setDepth(2); // Above tower image

        // Apply skin based on effective card (evo for ArcherEvo, base for Archer)
        const skinName = this.cardId === CardId.ArcherEvo ? "evo" : "base";
        if (this.spineObject.skeleton) {
            this.spineObject.skeleton.setSkinByName(skinName);
            this.spineObject.skeleton.setSlotsToSetupPose();
        }

        this._onPlayerHandCardAdded = addedCardId => {
            if (addedCardId === CardId.ArcherEvo) {
                this.evolve();
            }
        };
        eventBus.on(events.playerHand.cardAdded, this._onPlayerHandCardAdded);
    }

    evolve() {
        this.cardId = CardId.ArcherEvo;
        this.updateSkin("evo");
        this.maxHealth = getCardData(this.cardId)?.health;
        this.health = this.maxHealth;
        this.shootInterval = getCardData(this.cardId)?.shootInterval ?? 500;

        const pos = this.getSpineObjectPosition();
        const effectSpine = this.scene.spineManager.createSpineObject(pos.x, pos.y, "effects-data", "all-atlas", "evo_level_up", false);
        effectSpine.setScale(0.5);
        effectSpine.setDepth(3);
        const trackEntry = effectSpine.animationState.getCurrent(0);
        if (trackEntry) {
            trackEntry.listener = {
                complete: () => effectSpine.destroy(),
            };
        }
    }

    /**
     * Update the archer spine skin (e.g. when player upgrades to archer evo).
     * @param {string} skinName - "base" or "evo"
     */
    updateSkin(skinName) {
        if (this.spineObject?.skeleton) {
            this.spineObject.skeleton.setSkinByName(skinName);
            this.spineObject.skeleton.setSlotsToSetupPose();
        }
    }

    /**
     * Update shooting logic and arrows
     * @param {number} delta - Time delta in milliseconds
     */
    update(delta) {
        if (!this.isActive) {
            return;
        }

        // Update shooting timer
        if (this.scene.enemyManager) {
            const enemies = this.scene.enemyManager.getEnemies();
            if (enemies.length > 0) {
                // Only shoot when enemies are present
                this.shootTimer += delta;
                if (this.shootTimer >= this.shootInterval) {
                    this.shoot();
                    this.shootTimer = 0;
                }
            } else {
                // Reset timer when no enemies
                this.shootTimer = 0;
            }
        }

        // Update all arrows
        this.arrows.forEach(arrow => {
            if (arrow.isActive) {
                arrow.update(delta);
            }
        });

        // Remove destroyed arrows
        this.arrows = this.arrows.filter(arrow => {
            if (arrow.shouldRemove()) {
                return false;
            }
            return true;
        });
    }

    /**
     * Shoot at a target enemy
     */
    shoot() {
        if (!this.scene.enemyManager || !this.scene.gridManager) {
            return;
        }

        const enemies = this.scene.enemyManager.getEnemies();
        if (enemies.length === 0) {
            return; // No enemies to shoot at
        }

        const towerPos = this.getSpineObjectPosition();
        const snapped = this.scene.gridManager.snapToGrid(towerPos.x, towerPos.y);
        const centerCol = snapped.gridX;
        const centerRow = snapped.gridY;

        const area = getCardData(this.cardId)?.attackArea;
        if (!area || !area.type === "area") {
            throw new Error(`Invalid attack area for card ${this.cardId}`);
        }
        const enemiesInArea = enemies.filter(enemy => {
            if (!enemy || !enemy.sprite || enemy.isDead) {
                return false;
            }
            const enemySnapped = this.scene.gridManager.snapToGrid(enemy.sprite.x, enemy.sprite.y);
            const enemyCol = enemySnapped.gridX;
            const enemyRow = enemySnapped.gridY;
            return (
                enemyCol >= centerCol - area.left &&
                enemyCol <= centerCol + area.right &&
                enemyRow >= centerRow - area.top &&
                enemyRow <= centerRow + area.bottom
            );
        });

        if (enemiesInArea.length === 0) {
            return;
        }

        // Prefer non-boss enemies; only target boss if no others in area
        const nonBoss = enemiesInArea.filter(enemy => enemy.id !== EnemyIds.boss);
        const candidates = nonBoss.length > 0 ? nonBoss : enemiesInArea;

        // Select closest enemy among candidates
        let closestEnemy = null;
        let closestDistance = Infinity;
        candidates.forEach(enemy => {
            const dx = enemy.sprite.x - towerPos.x;
            const dy = enemy.sprite.y - towerPos.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            if (distance < closestDistance) {
                closestDistance = distance;
                closestEnemy = enemy;
            }
        });

        if (!closestEnemy || !closestEnemy.sprite) {
            return;
        }

        // Face the target: flip spine in X when shooting left (negative dx)
        const dx = closestEnemy.sprite.x - towerPos.x;
        const scaleX = dx < 0 ? -0.4 : 0.4;
        this.spineObject.setScale(scaleX, 0.4);

        // Trigger attack animation
        if (this.spineObject && this.spineObject.animationState) {
            // Play attack animation, then queue idle animation to play after it completes
            this.spineObject.animationState.setAnimation(0, "attack", false);
            this.spineObject.animationState.addAnimation(0, "idle", true, 0);
        }

        // Get archer position
        const archerPos = this.getSpineObjectPosition();

        // Create arrow with target enemy reference
        const x = archerPos.x + this.arrowInitOffsetX;
        const y = archerPos.y + this.arrowInitOffsetY;
        const damage = getCardData(this.cardId)?.damage;
        const arrow = new Arrow(this.scene, x, y, closestEnemy, damage);
        arrow.create();
        this.arrows.push(arrow);
    }

    /**
     * Called when the tower runs out of health. Play die animation.
     */
    onDead() {
        if (this.spineObject?.animationState) {
            this.spineObject.animationState.setAnimation(0, "die", false);
        }
    }

    destroy() {
        eventBus.removeListener(events.playerHand.cardAdded, this._onPlayerHandCardAdded);
        super.destroy();
        // Clean up arrows
        this.arrows.forEach(arrow => arrow.destroy());
        this.arrows = [];
    }
}

export default ArcherTower;

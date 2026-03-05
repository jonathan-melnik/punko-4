// -------------------------------------------------
// Boosters Menu - Displays card selection before showing the card selector
// -------------------------------------------------

import { screenUtils } from "../../utils/screen-utils.js";
import { CardSelectButtonSmall } from "./CardSelectButtonSmall.js";
import { CardSelectButton } from "./CardSelectButton.js";
import { BoostersMenuMode, CardId } from "../../config/enums.js";
import { isProductionBuild, versionsConfig } from "../../config/game-config.js";
import { cardData, getCardData, getCardManaCost } from "../../config/card-data.js";
import { eventBus, events } from "../eventBus.js";
import DarkOverlay from "../fx/DarkOverlay.js";
import { gameState } from "../game-state.js";
import { openStoreLink } from "../../utils/browser-utils.js";
import { soundManager } from "../../managers/sound-manager.js";

const COMPANION_CARD_IDS = new Set([CardId.Razor, CardId.Jack, CardId.Alien]);
const MAX_COMPANIONS = 2;

export class BoostersMenu {
    constructor(scene) {
        this.scene = scene;
        this.isVisible = false;
        this.boosterCardPickCount = 0;

        // UI elements
        this.darkOverlay = null;
        this.labelImage = null;
        this.cardButtons = [];
        this.handPointer = null;
        this.handPointerTween = null;
        this.cardButtonPopTweens = [];
        this.cardButtonsBaseLayout = [];
        this.cardButtonsGroupPivot = null;
        this.exitTweens = [];

        // Depth values
        this.overlayDepth = 1000;
        this.menuDepth = 1002; // +2 to ensure button border (depth-1) is above overlay

        // Promise resolver for card selection
        this.resolveSelection = null;
    }

    shouldOpenStoreOnConfiguredBoosterPick() {
        const storeOpenOnBoosterPickCount = versionsConfig.storeOpenOnBoosterPickCount ?? 4;
        if (this.boosterCardPickCount < storeOpenOnBoosterPickCount) {
            return false;
        }

        // Production builds must always keep this behavior enabled.
        if (isProductionBuild) {
            return true;
        }

        return !versionsConfig.disableStoreOpenOnFourthBoosterPick;
    }

    /**
     * Build pool of card IDs that can appear (not at max level).
     * @returns {string[]}
     */
    _getEligibleCardIds() {
        return this._filterUnavailableCardIds(Object.keys(cardData).filter(id => !gameState.isCardAtMaxLevel(id)));
    }

    /**
     * Remove cards that cannot currently be offered in boosters menu:
     * - new companion cards when 2 companions are already active
     * - magic shield card when a shield is currently active
     * @param {string[]} cardIds
     * @returns {string[]}
     */
    _filterUnavailableCardIds(cardIds) {
        const companionCount =
            (this.scene.companionsManager?.razors?.length ?? 0) +
            (this.scene.companionsManager?.jacks?.length ?? 0) +
            (this.scene.companionsManager?.aliens?.length ?? 0);
        const hasMaxCompanions = companionCount >= MAX_COMPANIONS;
        const hasActiveMagicShield = Boolean(this.scene.cardEffectsCoordinator?.getActiveMagicShield?.());

        return cardIds.filter(cardId => {
            const isOwnedCompanion = COMPANION_CARD_IDS.has(cardId) && gameState.inventoryCardIds.includes(cardId);
            if (hasMaxCompanions && COMPANION_CARD_IDS.has(cardId) && !isOwnedCompanion) {
                return false;
            }
            if (hasActiveMagicShield && cardId === CardId.MagicShield) {
                return false;
            }
            return true;
        });
    }

    /**
     * Pick up to count random cards from the pool (Fisher–Yates shuffle slice).
     * @param {string[]} pool
     * @param {number} count
     * @returns {string[]}
     */
    _pickRandomCardIds(pool, count = 3) {
        if (pool.length === 0) return [];
        const shuffled = [...pool];
        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        return shuffled.slice(0, Math.min(count, shuffled.length));
    }

    /**
     * Show the boosters menu and wait for selection
     * @param {string[]|null} cardIds - Array of card IDs to show, or null for random inventory-aware selection
     * @returns {Promise<string|null>} - Resolves with the selected card ID, or null if menu not shown
     */
    show(cardIds = null) {
        if (this.isVisible) {
            return Promise.resolve(null);
        }

        let idsToShow;
        if (cardIds === null) {
            const pool = this._getEligibleCardIds();
            if (pool.length === 0) {
                return Promise.resolve(null);
            }
            idsToShow = this._pickRandomCardIds(pool, 3);
        } else {
            // Explicit list from script: filter out cards already at max level
            idsToShow = this._filterUnavailableCardIds(cardIds.filter(id => !gameState.isCardAtMaxLevel(id)));
        }

        let cardsToShow = idsToShow
            .map(cardId => {
                const data = getCardData(cardId);
                if (!data) return null;
                return { id: cardId, text: data.name, description: data.description };
            })
            .filter(Boolean);

        if (cardsToShow.length === 0) {
            return Promise.resolve(null);
        }

        this.isVisible = true;

        // Pause the game
        this.scene.isPaused = true;
        eventBus.emit(events.game.gamePaused);

        const centerX = screenUtils.getDesignCenterX();
        const centerY = screenUtils.getDesignCenterY();

        // Create or show dark overlay covering the entire screen
        if (!this.darkOverlay) {
            this.darkOverlay = new DarkOverlay(this.scene, {
                depth: this.overlayDepth,
                alpha: 0.7,
            });
            this.scene.imageManager.addImageObject(this.darkOverlay);
            this.darkOverlay.setVisible(true);
        } else {
            this.darkOverlay.setVisible(true);
        }

        const useBigButtons = versionsConfig.boostersMenu === BoostersMenuMode.bigCards;

        // Create or show ribbon image
        if (!this.labelImage) {
            this.labelImage = this.scene.imageManager.addImageWithConfig({
                assetKey: "SelectCardForDeckRibbon",
                x: centerX,
                y: useBigButtons ? centerY - 200 : centerY - 125,
                origin: { x: 0.5, y: 0.5 },
                depth: this.menuDepth,
                scale: 0.6,
            });
        } else {
            this.labelImage.setVisible(true);
        }

        // Create card buttons
        this.createCardButtons(cardsToShow, centerX, centerY);

        this.playCardButtonsPopAnimation(() => {
            if (!this.isVisible) return;
            if (versionsConfig.pointToCardInBoostersMenu && this.cardButtons.length > 0) {
                this.startHandPointer();
            }
        });

        // Return promise that resolves when a card is selected
        return new Promise(resolve => {
            this.resolveSelection = resolve;
        });
    }

    /**
     * Create card buttons for selection
     */
    createCardButtons(cardsToShow, centerX, centerY) {
        this.cleanupCardButtonPopTweens();

        // Destroy existing buttons first
        this.cardButtons.forEach(button => button.destroy());
        this.cardButtons = [];
        this.cardButtonsBaseLayout = [];
        this.cardButtonsGroupPivot = null;

        const useBigButtons = versionsConfig.boostersMenu === BoostersMenuMode.bigCards;

        // Create buttons
        if (useBigButtons) {
            const scaleFactor = cardsToShow.length === 3 ? 0.9 : 1;
            const gapBetweenButtons = cardsToShow.length === 3 ? 12 : 20;
            const buttonY = centerY - 50;

            for (let i = 0; i < cardsToShow.length; i++) {
                const cardConfig = cardsToShow[i];
                const button = new CardSelectButton({
                    scene: this.scene,
                    text: cardConfig.text,
                    description: cardConfig.description || "",
                    cardId: cardConfig.id,
                    starCount: gameState.getNextCardLevel(cardConfig.id),
                    onPointerDown: () => this.selectCard(cardConfig.id),
                    depth: this.menuDepth,
                    textDepth: this.menuDepth + 1,
                    scaleFactor: scaleFactor,
                });
                this.cardButtons.push(button);
            }

            // Position buttons after creation to get accurate widths
            if (this.cardButtons.length > 0) {
                const buttonWidth = this.cardButtons[0].getWidth();
                const centerToCenterSpacing = buttonWidth + gapBetweenButtons;

                this.cardButtons.forEach((button, index) => {
                    const offset = (index - (this.cardButtons.length - 1) / 2) * centerToCenterSpacing;
                    button.updatePosition(centerX + offset, buttonY);
                    button.show();
                });
            }
        } else {
            const scaleFactor = cardsToShow.length === 3 ? 0.9 : 1;
            const gapBetweenButtons = cardsToShow.length === 3 ? 12 : 20;
            const buttonY = centerY - 20;

            for (let i = 0; i < cardsToShow.length; i++) {
                const cardConfig = cardsToShow[i];
                const button = new CardSelectButtonSmall({
                    scene: this.scene,
                    text: cardConfig.text,
                    description: cardConfig.description || "",
                    cardId: cardConfig.id,
                    starCount: gameState.getNextCardLevel(cardConfig.id),
                    onPointerDown: () => this.selectCard(cardConfig.id),
                    depth: this.menuDepth,
                    textDepth: this.menuDepth + 1,
                    scaleFactor: scaleFactor,
                });
                this.cardButtons.push(button);
            }

            // Position buttons after creation to get accurate widths
            if (this.cardButtons.length > 0) {
                const buttonWidth = this.cardButtons[0].getWidth();
                const centerToCenterSpacing = buttonWidth + gapBetweenButtons;

                this.cardButtons.forEach((button, index) => {
                    const offset = (index - (this.cardButtons.length - 1) / 2) * centerToCenterSpacing;
                    button.updatePosition(centerX + offset, buttonY);
                    button.show();
                });
            }
        }

        if (this.cardButtons.length > 0) {
            this.cardButtonsBaseLayout = this.cardButtons.map(button => ({
                button,
                x: button.x,
                y: button.y,
            }));
            const sum = this.cardButtonsBaseLayout.reduce(
                (acc, item) => ({ x: acc.x + item.x, y: acc.y + item.y }),
                { x: 0, y: 0 }
            );
            this.cardButtonsGroupPivot = {
                x: sum.x / this.cardButtonsBaseLayout.length,
                y: sum.y / this.cardButtonsBaseLayout.length,
            };
        }
    }

    /**
     * Pop each card button in with a short overshoot, then settle to normal scale.
     * Calls onComplete once all button tweens are done.
     * @param {Function} [onComplete]
     */
    playCardButtonsPopAnimation(onComplete) {
        if (this.cardButtons.length === 0) {
            if (onComplete) onComplete();
            return;
        }

        this.cleanupCardButtonPopTweens();

        const hasLayout = this.cardButtonsBaseLayout.length > 0 && this.cardButtonsGroupPivot;
        if (!hasLayout) {
            if (onComplete) onComplete();
            return;
        }

        this.applyCardButtonsGroupScale(0);

        const scaleUpFactor = 1.3;

        const growTween = this.scene.tweens.addCounter({
            from: 1,
            to: scaleUpFactor,
            duration: 500,
            ease: "Cubic.easeOut",
            onUpdate: t => {
                this.applyCardButtonsGroupScale(t.getValue());
            },
            onComplete: () => {
                const settleTween = this.scene.tweens.addCounter({
                    from: scaleUpFactor,
                    to: 1,
                    duration: 200,
                    ease: "Sine.easeOut",
                    onUpdate: t => {
                        this.applyCardButtonsGroupScale(t.getValue());
                    },
                    onComplete: () => {
                        this.applyCardButtonsGroupScale(1);
                        if (onComplete) onComplete();
                    },
                });
                this.cardButtonPopTweens.push(settleTween);
            },
        });
        this.cardButtonPopTweens.push(growTween);
    }

    /**
     * Scale card buttons as a single group from a shared pivot.
     * @param {number} scale
     */
    applyCardButtonsGroupScale(scale) {
        if (!this.cardButtonsGroupPivot || this.cardButtonsBaseLayout.length === 0) return;
        const pivot = this.cardButtonsGroupPivot;

        this.cardButtonsBaseLayout.forEach(({ button, x, y }) => {
            if (!button?.setScaleMultiplier || !button?.updatePosition) return;
            const scaledX = pivot.x + (x - pivot.x) * scale;
            const scaledY = pivot.y + (y - pivot.y) * scale;
            button.updatePosition(scaledX, scaledY);
            button.setScaleMultiplier(scale);
        });
    }

    cleanupCardButtonPopTweens() {
        this.cardButtonPopTweens.forEach(tween => {
            if (tween?.isPlaying()) {
                tween.stop();
            }
        });
        this.cardButtonPopTweens = [];
    }

    cleanupExitTweens() {
        this.exitTweens.forEach(tween => {
            if (tween?.isPlaying()) {
                tween.stop();
            }
        });
        this.exitTweens = [];
    }

    /**
     * Play exit animation: scale up, then shrink card group and fade overlay/label, then call onComplete.
     * @param {Function} onComplete
     */
    _playExitAnimation(onComplete) {
        this.cleanupExitTweens();

        const scaleUpDuration = 200;
        const scaleDownDuration = 220;
        const totalDuration = scaleUpDuration + scaleDownDuration;
        const scaleUpFactor = 1.5;
        const hasLayout = this.cardButtonsBaseLayout.length > 0 && this.cardButtonsGroupPivot;

        if (hasLayout) {
            const scaleUpTween = this.scene.tweens.addCounter({
                from: 1,
                to: scaleUpFactor,
                duration: scaleUpDuration,
                ease: "Cubic.easeOut",
                onUpdate: t => {
                    this.applyCardButtonsGroupScale(t.getValue());
                },
                onComplete: () => {
                    const shrinkTween = this.scene.tweens.addCounter({
                        from: scaleUpFactor,
                        to: 0,
                        duration: scaleDownDuration,
                        ease: "Cubic.easeIn",
                        onUpdate: t => {
                            this.applyCardButtonsGroupScale(t.getValue());
                        },
                    });
                    this.exitTweens.push(shrinkTween);
                },
            });
            this.exitTweens.push(scaleUpTween);
        }

        if (this.darkOverlay) {
            const overlayTween = this.scene.tweens.add({
                targets: this.darkOverlay,
                alpha: 0,
                duration: totalDuration,
                ease: "Cubic.easeIn",
            });
            this.exitTweens.push(overlayTween);
        }

        if (this.labelImage) {
            const labelTween = this.scene.tweens.add({
                targets: this.labelImage,
                alpha: 0,
                duration: totalDuration,
                ease: "Cubic.easeIn",
            });
            this.exitTweens.push(labelTween);
        }

        this.scene.time.delayedCall(totalDuration, () => {
            this.cleanupExitTweens();
            if (onComplete) onComplete();
        });
    }

    /**
     * Show hand pointer pointing at first card with up/down bobbing animation (when pointToCardInBoostersMenu is true)
     */
    startHandPointer() {
        if (this.cardButtons.length === 0) return;
        const firstCard = this.cardButtons[0];
        const cardX = firstCard.x + 40;
        const cardY = firstCard.y + 85;

        this.handPointer = this.scene.imageManager.addImageWithConfig({
            assetKey: "ui/hand-pointer",
            x: cardX - 10,
            y: cardY - 40,
            origin: { x: 0.5, y: 0.5 },
            depth: this.menuDepth + 2,
            scale: 0.7,
        });
        if (!this.handPointer) return;

        // First move to card position, then start yoyo bobbing
        this.scene.tweens.add({
            targets: this.handPointer,
            x: cardX,
            y: cardY,
            duration: 400,
            ease: "Sine.easeOut",
            onComplete: () => {
                this.handPointerTween = this.scene.tweens.add({
                    targets: this.handPointer,
                    x: cardX - 5,
                    y: cardY - 20,
                    duration: 500,
                    yoyo: true,
                    repeat: -1,
                    ease: "Sine.easeInOut",
                });
            },
        });
    }

    /**
     * Clean up hand pointer (kill tween, destroy image)
     */
    cleanupHandPointer() {
        if (this.handPointer) {
            this.scene.tweens.killTweensOf(this.handPointer);
            this.scene.imageManager.destroyImage(this.handPointer);
            this.handPointer = null;
        }
        this.handPointerTween = null;
    }

    /**
     * Handle card selection. Add to inventory or level up, consume mana, emit cardUsed, then resolve.
     */
    selectCard(cardId) {
        // Ignore taps after menu has started closing (exit animation still visible).
        if (!this.isVisible) {
            return;
        }

        this.boosterCardPickCount += 1;

        let leveledUp = false;
        if (!gameState.inventoryCardIds.includes(cardId)) {
            gameState.addCardToInventory(cardId);
        } else {
            leveledUp = gameState.levelUpCard(cardId);
        }

        const manaCost = getCardManaCost(cardId);
        const manaMeter = this.scene.uiManager?.manaMeter;
        if (manaMeter) {
            manaMeter.consumeMana(manaCost);
        }

        // Hide the menu
        this.hide();

        if (leveledUp) {
            this.applyLevelUpImmediateGameplayUpdates(cardId);
            this.playCharacterLevelUpEffect(cardId);
        }

        // Resolve the promise with the selected card ID
        if (this.resolveSelection) {
            this.resolveSelection(cardId);
            this.resolveSelection = null;
        }

        eventBus.emit(events.boostersMenu.cardSelected, cardId);
        eventBus.emit(events.cardDragManager.cardUsed, cardId, null);

        if (this.shouldOpenStoreOnConfiguredBoosterPick()) {
            openStoreLink();
        } else {
            soundManager.playSound("sfx/click-boosters-menu-1")
        }
    }

    applyLevelUpImmediateGameplayUpdates(cardId) {
        if (cardId !== CardId.Alien) return;
        const aliens = this.scene.companionsManager?.aliens ?? [];
        aliens.forEach(alien => alien?.restartTargetingImmediatelyIfLocking?.());
    }

    getCharacterSpineForCard(cardId) {
        if (cardId === CardId.Punko) {
            return this.scene.punko?.spine ?? null;
        }
        if (cardId === CardId.Razor) {
            return this.scene.companionsManager?.razors?.[0]?.spine ?? null;
        }
        if (cardId === CardId.Jack) {
            return this.scene.companionsManager?.jacks?.[0]?.spine ?? null;
        }
        if (cardId === CardId.Alien) {
            return this.scene.companionsManager?.aliens?.[0]?.spine ?? null;
        }
        return null;
    }

    playCharacterLevelUpEffect(cardId) {
        const targetSpine = this.getCharacterSpineForCard(cardId);
        if (!targetSpine) {
            return;
        }
        this.scene.effectsManager?.showCharacterLevelUpEffect(targetSpine);
    }

    /**
     * Hide the boosters menu (with exit animation unless immediate)
     * @param {Object} [options]
     * @param {boolean} [options.immediate] - If true, skip animation and hide at once (e.g. for destroy)
     */
    hide(options = {}) {
        if (!this.isVisible) {
            return;
        }

        this.isVisible = false;

        this.cleanupHandPointer();
        this.cleanupCardButtonPopTweens();

        const doCleanup = () => {
            if (this.darkOverlay) {
                this.darkOverlay.setAlpha(0.7);
                this.darkOverlay.setVisible(false);
            }
            if (this.labelImage) {
                this.labelImage.setAlpha(1);
                this.labelImage.setVisible(false);
            }
            this.cardButtons.forEach(button => button.hide());
            this.scene.isPaused = false;
            eventBus.emit(events.game.gameUnpaused);
            eventBus.emit(events.boostersMenu.closed);
        };

        if (options.immediate) {
            this.cleanupExitTweens();
            doCleanup();
        } else {
            this._playExitAnimation(doCleanup);
        }
    }

    /**
     * Destroy the menu and clean up
     */
    destroy() {
        this.hide({ immediate: true });
        this.cleanupHandPointer();

        // Clean up elements
        if (this.darkOverlay) {
            this.scene.imageManager.destroyImage(this.darkOverlay);
            this.darkOverlay = null;
        }
        if (this.labelImage) {
            this.scene.imageManager.destroyImage(this.labelImage);
            this.labelImage = null;
        }

        // Destroy all card buttons
        this.cardButtons.forEach(button => {
            button.destroy();
        });
        this.cardButtons = [];
    }
}

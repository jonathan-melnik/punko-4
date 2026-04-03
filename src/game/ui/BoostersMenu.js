// -------------------------------------------------
// Boosters Menu - Displays card selection before showing the card selector
// -------------------------------------------------

import { screenUtils } from "../../utils/screen-utils.js";
import { CardSelectButtonSmall } from "./CardSelectButtonSmall.js";
import { CardSelectButton } from "./CardSelectButton.js";
import { BoostersMenuMode, CardId } from "../../config/enums.js";
import { gameConfig, isProductionBuild, versionsConfig } from "../../config/game-config.js";
import { cardData, getAllSpellLevelDescriptions, getCardData, getCardManaCost, getSpellLevelUpDescription, SpellCardIds } from "../../config/card-data.js";
import { eventBus, events } from "../events/eventBus.js";
import DarkOverlay from "../fx/DarkOverlay.js";
import { gameState } from "../game-state.js";
import { openStoreLink } from "../../utils/browser-utils.js";
import { soundManager } from "../../managers/sound-manager.js";


export class BoostersMenu {
    constructor(scene) {
        this._logSpellDescriptionsDebugOnce();

        this.scene = scene;
        this.isVisible = false;
        this.isTreasurePick = false;
        this.applySelectionEffects = true;
        this.boosterCardPickCount = 0;

        // UI elements
        this.darkOverlay = null;
        this.labelImage = null;
        this.cardButtons = [];
        this.cardButtonsContainer = null;
        this.cardButtonsImageLayer = null;
        this.cardButtonsTextLayer = null;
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

        // Open store on the threshold pick, then every Nth pick after that.
        // Interval defaults to 1 to preserve current behavior.
        const configuredInterval = Number(versionsConfig.storeOpenOnBoosterPickInterval);
        const storeOpenOnBoosterPickInterval = Number.isFinite(configuredInterval) && configuredInterval >= 1
            ? Math.floor(configuredInterval)
            : 1;
        const picksSinceThreshold = this.boosterCardPickCount - storeOpenOnBoosterPickCount;
        const shouldOpenOnThisPick = picksSinceThreshold % storeOpenOnBoosterPickInterval === 0;
        if (!shouldOpenOnThisPick) {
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
        return Object.keys(cardData).filter(id => {
            if (versionsConfig.autoLevelPunkoOnBoosterPick && id === CardId.Punko) {
                return false;
            }
            return !gameState.isCardAtMaxLevel(id);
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
     * Get configured fixed cards for first boosters menu (if enabled), filtered to valid/eligible IDs.
     * @returns {string[]}
     */
    _getConfiguredFirstCardIds() {
        const configuredIds = gameConfig.boostersMenuFirstCardIds;
        if (!Array.isArray(configuredIds) || configuredIds.length === 0) {
            return [];
        }

        const uniqueValidIds = [];
        configuredIds.forEach(id => {
            if (typeof id !== "string") return;
            if (!cardData[id]) return;
            if (uniqueValidIds.includes(id)) return;
            uniqueValidIds.push(id);
        });

        return uniqueValidIds.filter(id => !gameState.isCardAtMaxLevel(id));
    }

    /**
     * Get configured fixed cards for every boosters menu, filtered to valid/eligible IDs.
     * @returns {string[]}
     */
    _getConfiguredAlwaysCardIds() {
        // Hard guard: this dev helper must never influence production runs.
        if (isProductionBuild) {
            return [];
        }

        const configuredIds = gameConfig.boostersMenuAlwaysCardIds;
        if (!Array.isArray(configuredIds) || configuredIds.length === 0) {
            return [];
        }

        const uniqueValidIds = [];
        configuredIds.forEach(id => {
            if (typeof id !== "string") return;
            if (!cardData[id]) return;
            if (uniqueValidIds.includes(id)) return;
            uniqueValidIds.push(id);
        });

        return uniqueValidIds.filter(id => !gameState.isCardAtMaxLevel(id));
    }

    /**
     * Get configured fixed cards for treasure/lootbox boosters menu picks.
     * Unlike boostersMenuAlwaysCardIds, this applies to all builds.
     * @returns {string[]}
     */
    _getConfiguredTreasureCardIds() {
        const configuredIds = gameConfig.boostersMenuTreasureCardIds;
        if (!Array.isArray(configuredIds) || configuredIds.length === 0) {
            return [];
        }
        const uniqueValidIds = [];
        configuredIds.forEach(id => {
            if (typeof id !== "string") return;
            if (!cardData[id]) return;
            if (uniqueValidIds.includes(id)) return;
            uniqueValidIds.push(id);
        });
        return uniqueValidIds.filter(id => !gameState.isCardAtMaxLevel(id));
    }

    _sanitizeCardIds(candidateIds = []) {
        const uniqueCandidateIds = [];
        candidateIds.forEach(id => {
            if (typeof id !== "string") return;
            if (!cardData[id]) return;
            if (uniqueCandidateIds.includes(id)) return;
            uniqueCandidateIds.push(id);
        });
        const eligiblePool = this._getEligibleCardIds();
        return uniqueCandidateIds.filter(id => eligiblePool.includes(id));
    }

    _mergeAndFillCardIds(preferredIds = [], count = 3) {
        const eligiblePool = this._getEligibleCardIds();
        const merged = [];

        preferredIds.forEach(id => {
            if (!eligiblePool.includes(id)) return;
            if (merged.includes(id)) return;
            merged.push(id);
        });

        if (merged.length >= count) {
            return merged.slice(0, count);
        }

        const fillPool = eligiblePool.filter(id => !merged.includes(id));
        const randomFill = this._pickRandomCardIds(fillPool, count - merged.length);
        return [...merged, ...randomFill];
    }

    /**
     * Normalize candidate IDs, remove maxed cards, and fill with random eligible cards up to count.
     * @param {string[]} candidateIds
     * @param {number} count
     * @returns {string[]}
     */
    _sanitizeAndFillCardIds(candidateIds = [], count = 3) {
        const uniqueCandidateIds = [];
        candidateIds.forEach(id => {
            if (typeof id !== "string") return;
            if (!cardData[id]) return;
            if (uniqueCandidateIds.includes(id)) return;
            uniqueCandidateIds.push(id);
        });
        return this._mergeAndFillCardIds(uniqueCandidateIds, count);
    }

    /**
     * Show the boosters menu and wait for selection
     * @param {string[]|null} cardIds - Array of card IDs to show, or null for random inventory-aware selection
     * @returns {Promise<string|null>} - Resolves with the selected card ID, or null if menu not shown
     */
    show(cardIds = null, options = {}) {
        if (this.isVisible) {
            return Promise.resolve(null);
        }

        this.isTreasurePick = options.treasurePick === true;
        this.applySelectionEffects = options.applySelectionEffects !== false;

        let idsToShow;
        if (cardIds === null) {
            const configuredTreasureIds = this._getConfiguredTreasureCardIds();
            if (this.isTreasurePick && configuredTreasureIds.length > 0) {
                idsToShow = configuredTreasureIds;
            }
            const configuredAlwaysIds = this._getConfiguredAlwaysCardIds();
            const isFirstBoosterPick = this.boosterCardPickCount === 0;
            if (!idsToShow && isFirstBoosterPick) {
                const configuredFirstIds = this._getConfiguredFirstCardIds();
                if (configuredFirstIds.length > 0) {
                    idsToShow = this._mergeAndFillCardIds([...configuredAlwaysIds, ...configuredFirstIds], 3);
                }
            }

            if (idsToShow && idsToShow.length > 0) {
                // Keep configured first pick cards (possibly with random fill).
            } else {
                let pool = this._getEligibleCardIds();
                if (pool.length === 0 && this.isTreasurePick) {
                    pool = Object.keys(cardData).filter(id => !gameState.isCardAtMaxLevel(id));
                }
                if (pool.length === 0) {
                    return Promise.resolve(null);
                }
                if (this.isTreasurePick) {
                    if (configuredTreasureIds.length > 0) {
                        idsToShow = configuredTreasureIds;
                    } else {
                        const preferredTreasureIds = configuredAlwaysIds.filter(id => pool.includes(id));
                        const randomFill = this._pickRandomCardIds(
                            pool.filter(id => !preferredTreasureIds.includes(id)),
                            3 - preferredTreasureIds.length
                        );
                        idsToShow = [...preferredTreasureIds, ...randomFill].slice(0, 3);
                    }
                } else {
                    idsToShow = this._mergeAndFillCardIds(configuredAlwaysIds, 3);
                }
            }
        } else {
            // Explicit list from script: filter out cards already at max level
            idsToShow = cardIds.filter(id => !gameState.isCardAtMaxLevel(id));
        }

        const hasStrictTreasureCardConfig = this.isTreasurePick && this._getConfiguredTreasureCardIds().length > 0;
        idsToShow = hasStrictTreasureCardConfig
            ? this._sanitizeCardIds(idsToShow)
            : this._sanitizeAndFillCardIds(idsToShow, 3);

        let cardsToShow = idsToShow
            .map(cardId => {
                const data = getCardData(cardId);
                if (!data) return null;
                return {
                    id: cardId,
                    text: data.name,
                    description: this.getCardDescriptionForMenu(cardId, data.description),
                };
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

        const useBigButtons = versionsConfig.useBigCardsInBoostersMenu;

        // Create or show ribbon image
        if (!this.labelImage) {
            this.labelImage = this.scene.imageManager.addImageWithConfig({
                assetKey: "SelectCardForDeckRibbon",
                x: centerX,
                y: useBigButtons ? centerY - 120 : centerY - 125,
                origin: { x: 0.5, y: 0.5 },
                depth: this.menuDepth,
                scale: 0.6,
            });
        } else {
            this.labelImage.setVisible(true);
        }

        // Create card buttons
        if (!this.cardButtonsContainer) {
            this.cardButtonsContainer = this.scene.add.container(0, 0);
            this.cardButtonsContainer.setDepth(this.menuDepth);
            this.cardButtonsImageLayer = this.scene.add.container(0, 0);
            this.cardButtonsImageLayer.setDepth(0);
            this.cardButtonsTextLayer = this.scene.add.container(0, 0);
            this.cardButtonsTextLayer.setDepth(1);
            this.cardButtonsContainer.add(this.cardButtonsImageLayer);
            this.cardButtonsContainer.add(this.cardButtonsTextLayer);
        } else {
            this.cardButtonsContainer.setVisible(true);
        }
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

    getCardDescriptionForMenu(cardId, defaultDescription = "") {
        if (cardId === CardId.Punko) {
            const nextStarCount = gameState.getNextCardLevel(CardId.Punko);
            const punkoOffer = gameState.getPunkoOffer(nextStarCount, true);
            return gameState.formatPunkoOfferDescription(punkoOffer);
        }

        if (!SpellCardIds.includes(cardId)) {
            return defaultDescription;
        }

        const nextSpellLevel = gameState.getNextCardLevel(cardId);
        return getSpellLevelUpDescription(cardId, nextSpellLevel, defaultDescription);
    }

    _logSpellDescriptionsDebugOnce() {
        if (BoostersMenu._didLogSpellDescriptionsDebug || !gameConfig.debug.debugLogAllSpellLevelDescriptions) {
            return;
        }

        BoostersMenu._didLogSpellDescriptionsDebug = true;

        SpellCardIds.forEach(cardId => {
            const card = getCardData(cardId);
            const entries = getAllSpellLevelDescriptions(cardId);
            console.group(card?.name || cardId);
            entries.forEach(entry => {
                console.log(`L${entry.level}: ${entry.description || "(empty)"}`);
            });
            console.groupEnd();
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

        const useBigButtons = versionsConfig.useBigCardsInBoostersMenu;
        const getMenuCardStarCount = cardId => (
            cardId === CardId.Punko
                ? gameState.getCardLevel(CardId.Punko)
                : gameState.getNextCardLevel(cardId)
        );

        // Create buttons
        if (useBigButtons) {
            const scaleFactor = cardsToShow.length === 3 ? 0.9 : 1;
            const gapBetweenButtons = cardsToShow.length === 3 ? 8 : 20;
            const buttonY = centerY + 30;

            for (let i = 0; i < cardsToShow.length; i++) {
                const cardConfig = cardsToShow[i];
                const button = new CardSelectButton({
                    scene: this.scene,
                    parentContainer: this.cardButtonsImageLayer,
                    textParentContainer: this.cardButtonsTextLayer,
                    text: cardConfig.text,
                    description: cardConfig.description || "",
                    cardId: cardConfig.id,
                    starCount: getMenuCardStarCount(cardConfig.id),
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
                    parentContainer: this.cardButtonsImageLayer,
                    textParentContainer: this.cardButtonsTextLayer,
                    text: cardConfig.text,
                    description: cardConfig.description || "",
                    cardId: cardConfig.id,
                    starCount: getMenuCardStarCount(cardConfig.id),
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
     * Handle card selection. Add to inventory or level up, consume mana, emit card events, then resolve.
     */
    selectCard(cardId) {
        // Ignore taps after menu has started closing (exit animation still visible).
        if (!this.isVisible) {
            return;
        }

        const selectedStarCount = gameState.getNextCardLevel(cardId);

        let leveledUp = false;
        if (this.applySelectionEffects) {
            this.boosterCardPickCount += 1;

            if (!gameState.inventoryCardIds.includes(cardId)) {
                gameState.addCardToInventory(cardId);
            } else {
                leveledUp = gameState.levelUpCard(cardId);
            }

            if (!this.isTreasurePick) {
                const manaCost = getCardManaCost(cardId);
                const manaMeter = this.scene.uiManager?.manaMeter;
                if (manaMeter) {
                    manaMeter.consumeMana(manaCost);
                }
            }
        }

        // Hide the menu
        this.hide();

        if (leveledUp) {
            this.applyLevelUpImmediateGameplayUpdates(cardId, selectedStarCount);
            // this.playCharacterLevelUpEffect(cardId);
        }

        if (
            this.applySelectionEffects
            &&
            versionsConfig.autoLevelPunkoOnBoosterPick
            && cardId !== CardId.Punko
            && !gameState.isCardAtMaxLevel(CardId.Punko)
        ) {
            const punkoSelectedStarCount = gameState.getNextCardLevel(CardId.Punko);
            const punkoLeveledUp = gameState.levelUpCard(CardId.Punko);
            if (punkoLeveledUp) {
                this.applyLevelUpImmediateGameplayUpdates(CardId.Punko, punkoSelectedStarCount);
            }
        }

        // Resolve the promise with the selected card ID
        if (this.resolveSelection) {
            this.resolveSelection(this.isTreasurePick ? null : cardId);
            this.resolveSelection = null;
        }

        // Emit selected-card event for all boosters picks, including prize-block picks
        // where applySelectionEffects is false. Companion unlocks listen to this signal.
        eventBus.emit(events.boostersMenu.cardSelected, cardId, {
            starCount: selectedStarCount,
            applySelectionEffects: this.applySelectionEffects,
            treasurePick: this.isTreasurePick,
        });

        if (this.applySelectionEffects) {
            eventBus.emit(events.cardDragManager.cardUsed, cardId, null);
        }

        if (this.applySelectionEffects && this.shouldOpenStoreOnConfiguredBoosterPick()) {
            openStoreLink();
        } else {
            soundManager.playSound("sfx/click-boosters-menu-1")
        }
    }

    applyLevelUpImmediateGameplayUpdates(cardId, starCount) {
        if (cardId !== CardId.Punko) {
            return;
        }
        const offer = gameState.consumePunkoOffer(starCount);
        gameState.applyPunkoOffer(offer);
    }

    getCharacterSpineForCard(cardId) {
        if (cardId === CardId.Punko) {
            return this.scene.punko?.spine ?? null;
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
            if (this.cardButtonsContainer) {
                this.cardButtonsContainer.setVisible(false);
            }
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
        if (this.cardButtonsContainer) {
            this.cardButtonsContainer.destroy();
            this.cardButtonsContainer = null;
        }
        this.cardButtonsImageLayer = null;
        this.cardButtonsTextLayer = null;
    }
}

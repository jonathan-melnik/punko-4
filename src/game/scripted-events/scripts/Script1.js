import { createSpawnGroup } from "../createSpawnGroup.js";
import { CameraZoomMode, PunkoTalksMode, ScriptIds } from "../../../config/enums.js";
import { versionsConfig } from "../../../config/game-config.js";
import { CardId } from "../../../config/card-data.js";
import Script from "../Script.js";

class Script1 extends Script {
    constructor(scene) {
        super(scene, ScriptIds.script1, ["boostersMenuCardSelected"]);

        const alignment = [];
        alignment.push("");
        alignment.push("b    M");
        alignment.push("F M  b");
        alignment.push(" F F ");
        alignment.push("  M  ");
        alignment.push("M  F");
        const enemyGroup = createSpawnGroup(alignment, 185, versionsConfig.enemiesStaticUntilAction ? 280 : 220);

        this.events.push({
            type: "showRedBorder",
        });
        this.events.push({
            type: "setShootingEnabled",
            enabled: false,
        });

        if (versionsConfig.cameraZoom === CameraZoomMode.startOnly || versionsConfig.cameraZoom === CameraZoomMode.all) {
            this.events.push({
                type: "cameraTransition",
                transition: { type: "zoomTo", x: 180, y: 250, zoom: 1.8, duration: 600 },
            });
        }
        this.events.push({
            type: "cameraTransition",
            transition: { type: "shake", duration: 1700, delay: 0 },
        });

        this.events.push({
            type: "wait",
            duration: versionsConfig.delays?.spawnEnemies?.init || 500,
        });

        for (const position of enemyGroup) {
            this.events.push({
                type: "spawnEnemy",
                enemyType: position.enemyType,
                x: position.x,
                y: position.y,
                playSpawnAnimation: true,
            });
        }

        this.events.push({
            type: "setShootingEnabled",
            enabled: true,
        });

        this.events.push({
            type: "wait",
            duration: 500,
        });

        this.events.push({
            type: "showSurviveTheZombies",
            fadeDuration: 500,
        });

        if (versionsConfig.cameraZoom === CameraZoomMode.startOnly || versionsConfig.cameraZoom === CameraZoomMode.all) {
            this.events.push({
                type: "cameraTransition",
                transition: { type: "reset", duration: 300 },
            });
        }

        this.events.push({
            type: "hideRedBorder",
        });

        this.events.push({
            type: "wait",
            duration: 600,
        });

        this.events.push({
            type: "hideSurviveTheZombies",
            fadeDuration: 500,
        });

        if (versionsConfig.punkoTalks === PunkoTalksMode.startOnly || versionsConfig.punkoTalks === PunkoTalksMode.all) {
            this.events.push({
                type: "showPunkoWithCards",
            });

            this.events.push({
                type: "wait",
                duration: 1000,
            });
        }
        // script.events.push("jump");

        if (versionsConfig.enemiesStaticUntilAction) {
            this.events.push({
                type: "wait",
                duration: 1000,
            });
            this.events.push({
                type: "stopShootingUntilCardUsed",
                dontWait: true,
            });
        }

        if (versionsConfig.delays?.showBoostersMenu?.script1) {
            this.events.push({
                type: "wait",
                duration: versionsConfig.delays?.showBoostersMenu?.script1,
            });
        }

        if (versionsConfig.showPunkoInBoostersMenu?.punkoWithCards) {
            this.events.push({
                type: "showPunkoWithCards",
                dontWait: true,
            });

            this.events.push({
                type: "wait",
                duration: 1000,
            });
        }
        // Show boosters menu first - player selects 1 of 3 cards to add to their hand
        this.events.push({
            type: "showBoostersMenu",
            cardIds: versionsConfig.values?.script1?.cardIds || [CardId.VolleyOfArrows, CardId.Fireball],
        });

        // find "jump", and remove everything up to it
        const jumpIndex = this.events.findIndex(event => event === "jump");
        if (jumpIndex !== -1) {
            this.events.splice(0, jumpIndex);
        }
    }

    async onCompletion() {
        // Check if player has Archer card in hand
        const hasArcherCard = this.scene.playerHand?.cardIds?.includes(CardId.Archer);
        if (hasArcherCard) {
            await this.scene.scriptedEventsManager.play(ScriptIds.script2Archer);
        } else {
            await this.scene.scriptedEventsManager.play(ScriptIds.script2);
        }
    }
}

export default Script1;

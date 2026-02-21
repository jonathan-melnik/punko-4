import { createSpawnGroup } from "../createSpawnGroup.js";
import { CameraZoomMode, HandPointerDirection, PunkoTalksMode, ScriptIds } from "../../../config/enums.js";
import { versionsConfig } from "../../../config/game-config.js";
import { CardId } from "../../../config/card-data.js";
import Script from "../Script.js";

class Script3Archer extends Script {
    constructor(scene) {
        super(scene, ScriptIds.script3Archer, ["secondTowerPlaced"]);

        // Second script - runs after all enemies from script1 are defeated
        let alignment = [];
        alignment.push("  b  M  ");
        alignment.push("");
        alignment.push(" B  b    F");
        alignment.push(" b  F  M ");
        alignment.push(" M F b  ");
        alignment.push("");
        alignment.push("   F  B    ");
        alignment.push(" B  ");

        const enemyGroup = createSpawnGroup(alignment, 180, 210 + (versionsConfig.offsets?.script2?.spawn?.enemies?.y || 0));

        this.events.push({
            type: "showRedBorder",
        });

        this.events.push({
            type: "setShootingEnabled",
            enabled: false,
        });

        if (versionsConfig.cameraZoom === CameraZoomMode.all) {
            this.events.push({
                type: "cameraTransition",
                transition: { type: "zoomTo", x: 180, y: 250, zoom: 1.8, duration: 600 },
            });
        }

        this.events.push({
            type: "wait",
            duration: 500,
        });

        this.events.push({
            type: "setGravestoneSpawnEnabled",
            enabled: true,
        });

        for (const slot of enemyGroup) {
            this.events.push({
                type: "spawnEnemy",
                enemyType: slot.enemyType,
                x: slot.x,
                y: slot.y,
                playSpawnAnimation: true,
            });
        }

        this.events.push({
            type: "enemiesStream",
            enemyChances: {
                M: 6,
                F: 6,
                B: 2,
                b: 3,
            },
            newRowY: 100,
            secondsPerRow: 2,
            enemiesPerRow: () => {
                return Math.floor(Math.random() * 5) + 1;
            },
        });

        this.events.push({
            type: "cameraTransition",
            transition: { type: "shake", duration: 1000, pause: true },
        });

        this.events.push({
            type: "setShootingEnabled",
            enabled: true,
        });

        this.events.push({
            type: "wait",
            duration: 500,
        });

        if (versionsConfig.cameraZoom === CameraZoomMode.all) {
            this.events.push({
                type: "cameraTransition",
                transition: { type: "reset", duration: 300 },
            });
        }

        this.events.push({
            type: "hideRedBorder",
        });

        // this.events.push("jump-end");

        this.events.push({
            type: "wait",
            duration: 1000,
        });

        this.events.push({
            type: "showCardSelector",
            withHandPointer: true,
            direction: HandPointerDirection.alternateSides,
            movementLength: 200,
            dontWait: true,
        });

        this.events.push({
            type: "removeCardCooldown",
            cardId: CardId.Archer,
        });

        // find "jump", and remove everything up to it
        const jumpIndex = this.events.findIndex(event => event === "jump");
        if (jumpIndex !== -1) {
            this.events.splice(0, jumpIndex);
        }

        // find "jump-end", and remove everything after it
        const jumpEndIndex = this.events.findIndex(event => event === "jump-end");
        if (jumpEndIndex !== -1) {
            this.events.splice(jumpEndIndex);
        }
    }

    async onCompletion() {
        await this.scene.scriptedEventsManager.play(ScriptIds.script4Archer);
    }
}

export default Script3Archer;

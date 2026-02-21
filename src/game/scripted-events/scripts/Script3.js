import { createSpawnGroup } from "../createSpawnGroup.js";
import { BoostersMenuMode, CameraZoomMode, PunkoTalksMode, ScriptIds } from "../../../config/enums.js";
import { versionsConfig } from "../../../config/game-config.js";
import { CardId } from "../../../config/card-data.js";
import Script from "../Script.js";

class Script3 extends Script {
    constructor(scene) {
        super(scene, ScriptIds.script3, ["allScriptEnemiesDeadMinusBoss", "noActiveFireballOnScreen"]);

        // Second script - runs after all enemies from script1 are defeated
        let enemiesAlignment = [];
        enemiesAlignment.push("");
        enemiesAlignment.push("F M");
        enemiesAlignment.push("FM");
        enemiesAlignment.push("b M");
        enemiesAlignment.push("");
        enemiesAlignment.push("");
        enemiesAlignment.push("");
        enemiesAlignment.push("");
        enemiesAlignment.push("");
        enemiesAlignment.push("");
        enemiesAlignment.push("MB ");
        enemiesAlignment.push("Mb");
        enemiesAlignment.push("");
        enemiesAlignment.push("F M");
        enemiesAlignment.push("FM");
        enemiesAlignment.push("b M");
        enemiesAlignment.push("");
        enemiesAlignment.push(" FB");
        enemiesAlignment.push("MF");
        enemiesAlignment.push("");
        enemiesAlignment.push("B");

        enemiesAlignment = versionsConfig.enemiesAlignment || enemiesAlignment;

        const enemyGroup = createSpawnGroup(enemiesAlignment, 180, 150 + (versionsConfig.offsets?.script2?.spawn?.enemies?.y || 0));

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
            type: "spawnEnemy",
            enemyType: "ButcherZombieBoss",
            x: 180,
            y: 50 + (versionsConfig.offsets?.script2?.spawn?.boss?.y || 0),
            playSpawnAnimation: true,
        });

        this.events.push({
            type: "setGravestoneSpawnEnabled",
            enabled: false,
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

        this.events.push({
            type: "wait",
            duration: 1000,
        });

        // script.actions.push("jump");

        if (versionsConfig.punkoTalks === PunkoTalksMode.all && !versionsConfig.showPunkoInBoostersMenu?.punkoAngry) {
            this.events.push({
                type: "showPunkoAngry",
            });
        }

        if (versionsConfig.boostersMenu !== BoostersMenuMode.none) {
            if (versionsConfig.delays?.showBoostersMenu?.script2) {
                this.events.push({
                    type: "wait",
                    duration: versionsConfig.delays?.showBoostersMenu?.script2,
                });
            }
            if (versionsConfig.showPunkoInBoostersMenu?.punkoAngry) {
                this.events.push({
                    type: "showPunkoAngry",
                    dontWait: true,
                });

                this.events.push({
                    type: "wait",
                    duration: 500,
                });
            }
            // Show boosters menu first - player selects a card to add to their hand
            this.events.push({
                type: "showBoostersMenu",
                cardIds: versionsConfig.values?.script2?.cardIds || [CardId.VolleyOfArrows, CardId.Fireball],
            });
        } else {
            this.events.push({
                type: "addCards",
                cardIds: versionsConfig.values?.script2?.cardIds || [CardId.VolleyOfArrows, CardId.Fireball],
            });
        }

        this.events.push({
            type: "showCardSelector",
        });

        // find "jump", and remove everything up to it
        const jumpIndex = this.events.findIndex(event => event === "jump");
        if (jumpIndex !== -1) {
            this.events.splice(0, jumpIndex);
        }
    }

    async onCompletion() {
        await this.scene.scriptedEventsManager.play(ScriptIds.script4);
    }
}

export default Script3;

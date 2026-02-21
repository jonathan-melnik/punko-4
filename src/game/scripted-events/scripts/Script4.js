import { BoostersMenuMode, PunkoTalksMode, ScriptIds } from "../../../config/enums.js";
import { versionsConfig } from "../../../config/game-config.js";
import { CardId } from "../../../config/card-data.js";
import Script from "../Script.js";

class Script4 extends Script {
    constructor(scene) {
        super(scene, ScriptIds.script4, ["allEnemiesDead"]);

        this.events.push({
            type: "wait",
            duration: 1000,
        });

        // script.actions.push("jump");

        if (versionsConfig.punkoTalks === PunkoTalksMode.all && !versionsConfig.showPunkoInBoostersMenu?.punkoThunder) {
            this.events.push({
                type: "showPunkoThunder",
            });
        }

        if (versionsConfig.boostersMenu !== BoostersMenuMode.none) {
            if (versionsConfig.delays?.showBoostersMenu?.script3) {
                this.events.push({
                    type: "wait",
                    duration: versionsConfig.delays?.showBoostersMenu?.script3,
                });
            }
            if (versionsConfig.showPunkoInBoostersMenu?.punkoThunder) {
                this.events.push({
                    type: "showPunkoThunder",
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
                cardIds: [CardId.LightningBolt],
            });
        } else {
            this.events.push({
                type: "setCards",
                cardIds: [CardId.LightningBolt],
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
        await this.scene.onGameComplete();
    }
}

export default Script4;

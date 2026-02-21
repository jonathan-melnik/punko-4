import { ScriptIds } from "../../../config/enums.js";
import { versionsConfig } from "../../../config/game-config.js";
import { CardId } from "../../../config/card-data.js";
import Script from "../Script.js";

class Script1 extends Script {
    constructor(scene) {
        super(scene, ScriptIds.script1, ["boostersMenuCardSelected"]);

        this.events.push({
            type: "showSurviveTheZombies",
            fadeDuration: 500,
        });

        // this.events.push({
        //     type: "showRedBorder",
        //     duration: 1000,
        // });

        this.events.push({
            type: "wait",
            duration: 1000,
        });

        this.events.push({
            type: "hideSurviveTheZombies",
            fadeDuration: 500,
        });

        // script.events.push("jump");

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

    }
}

export default Script1;

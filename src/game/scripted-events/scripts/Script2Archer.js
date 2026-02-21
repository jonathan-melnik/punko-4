import { ScriptIds } from "../../../config/enums.js";
import Script from "../Script.js";
import { HandPointerDirection } from "../../../config/enums.js";

class Script2Archer extends Script {
    constructor(scene) {
        super(scene, ScriptIds.script2Archer, ["allEnemiesDead"], 1000);

        this.events.push({
            type: "showCardSelector",
            withHandPointer: true,
            direction: HandPointerDirection.vertical,
            movementLength: 200,
            dontWait: true,
        });

        this.events.push({
            type: "pauseGameUntilCardUsed",
        });
    }

    async onCompletion() {
        await this.scene.scriptedEventsManager.play(ScriptIds.script3Archer);
    }
}

export default Script2Archer;

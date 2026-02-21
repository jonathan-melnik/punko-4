import Script from "../Script.js";
import { ScriptIds } from "../../../config/enums.js";

class Script2 extends Script {
    constructor(scene) {
        super(scene, ScriptIds.script2, ["allEnemiesDead"], 1800);

        this.events.push({
            type: "showCardSelector",
            withHandPointer: true,
            dontWait: true,
        });
    }

    async onCompletion() {
        await this.scene.scriptedEventsManager.play(ScriptIds.script3);
    }
}

export default Script2;

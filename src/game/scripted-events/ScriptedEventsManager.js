import { ScriptedEvents } from "./ScriptedEvents.js";
import { EventEmitter } from "./EventEmitter.js";

import Script1 from "./scripts/Script1.js";
import Script2 from "./scripts/Script2.js";
import Script2Archer from "./scripts/Script2Archer.js";
import Script3 from "./scripts/Script3.js";
import Script3Archer from "./scripts/Script3Archer.js";
import Script4 from "./scripts/Script4.js";
import Script4Archer from "./scripts/Script4Archer.js";
import { ScriptIds } from "../../config/enums.js";
import Script5Archer from "./scripts/Script5Archer.js";

export class ScriptedEventsManager extends EventEmitter {
    constructor(scene) {
        super();
        this.scene = scene;
        this.currentScriptedEvents = null;
        // Keep track of all ScriptedEvents instances for cleanup
        this.allScriptedEvents = [];
    }

    async play(scriptId) {
        const script = this.createScript(scriptId);
        const scriptedEvents = new ScriptedEvents(this.scene);
        this.currentScriptedEvents = scriptedEvents;
        this.allScriptedEvents.push(scriptedEvents);
        await scriptedEvents.play(script, () => this.onScriptComplete(script));
        // Clear reference if this was the current instance
        if (this.currentScriptedEvents === scriptedEvents) {
            this.currentScriptedEvents = null;
        }
        return scriptedEvents;
    }

    createScript(scriptId) {
        const classMap = {
            [ScriptIds.script1]: Script1,
            [ScriptIds.script2]: Script2,
            [ScriptIds.script3]: Script3,
            [ScriptIds.script4]: Script4,
            [ScriptIds.script2Archer]: Script2Archer,
            [ScriptIds.script3Archer]: Script3Archer,
            [ScriptIds.script4Archer]: Script4Archer,
            [ScriptIds.script5Archer]: Script5Archer,
        };
        const ScriptClass = classMap[scriptId];
        return new ScriptClass(this.scene);
    }

    start(script) {
        const scriptedEvents = new ScriptedEvents(this.scene);
        this.currentScriptedEvents = scriptedEvents;
        this.allScriptedEvents.push(scriptedEvents);
        scriptedEvents.start(script);
        return scriptedEvents;
    }

    /**
     * Clean up hand pointer from any active ShowCardSelectorEvent
     */
    cleanupHandPointer() {
        // Clean up from all ScriptedEvents instances (not just the current one)
        for (const scriptedEvents of this.allScriptedEvents) {
            scriptedEvents.cleanupHandPointer();
        }
    }
}

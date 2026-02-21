import { ScriptedEvents } from "./ScriptedEvents.js";
import { EventEmitter } from "./EventEmitter.js";

import Script1 from "./scripts/Script1.js";
import { ScriptIds } from "../../config/enums.js";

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

import { EventEmitter } from "./EventEmitter.js";

import Script1 from "./scripts/Script1.js";
import { ScriptIds } from "../../config/enums.js";

export class ScriptManager extends EventEmitter {
    constructor(scene) {
        super();
        this.scene = scene;
        this.currentScript = null;
        this.allScripts = [];
    }

    async play(scriptId) {
        const script = this.createScript(scriptId);
        this.currentScript = script;
        this.allScripts.push(script);
        await script.play(() => this._onScriptComplete(script));
        if (this.currentScript === script) {
            this.currentScript = null;
        }
        return script;
    }

    createScript(scriptId) {
        const classMap = {
            [ScriptIds.script1]: Script1,
        };
        const ScriptClass = classMap[scriptId];
        return new ScriptClass(this.scene);
    }

    start(script) {
        this.currentScript = script;
        this.allScripts.push(script);
        script.start();
        return script;
    }

    _onScriptComplete(script) {
        this.emit("scriptComplete", script);
        if (this.currentScript === script) {
            this.currentScript = null;
        }
    }

    /**
     * Clean up hand pointer from any active ShowCardSelectorEvent
     */
    cleanupHandPointer() {
        for (const s of this.allScripts) {
            s.cleanupHandPointer();
        }
    }
}

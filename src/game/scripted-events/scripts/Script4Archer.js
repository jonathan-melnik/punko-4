import { CardId } from "../../../config/card-data.js";
import Script from "../Script.js";
import { ScriptIds } from "../../../config/enums.js";

class Script4Archer extends Script {
    constructor(scene) {
        super(scene, ScriptIds.script4Archer, ["allEnemiesDeadMinusBoss"]);

        this.events.push({
            type: "wait",
            duration: 4000,
        });

        this.events.push({
            type: "showPunkoAngry",
            dontWait: true,
        });

        this.events.push({
            type: "wait",
            duration: 500,
        });

        // Show boosters menu first - player selects a card to add to their hand
        this.events.push({
            type: "showBoostersMenu",
            cardIds: [CardId.ArcherEvo, CardId.Fireball],
        });

        this.events.push({
            type: "showCardSelector",
        });

        this.events.push({
            type: "showRedBorder",
        });

        this.events.push({
            type: "wait",
            duration: 1500,
        });

        this.events.push({
            type: "cameraTransition",
            transition: { type: "shake", duration: 1000, delay: 0 },
        });

        this.events.push({
            type: "wait",
            duration: 500,
        });

        this.events.push({
            type: "spawnEnemy",
            enemyType: "ButcherZombieBoss",
            x: 180,
            y: 250,
            playSpawnAnimation: true,
        });

        this.events.push({
            type: "hideRedBorder",
        });

        this.events.push({
            type: "wait",
            duration: 4000,
        });

        this.events.push({
            type: "stopEnemiesStream",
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
        await this.scene.scriptedEventsManager.play(ScriptIds.script5Archer);
    }
}

export default Script4Archer;

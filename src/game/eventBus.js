// Event bus - Global event system independent of scene
import { EventEmitter } from "./scripted-events/EventEmitter.js";

export class EventBus extends EventEmitter {
    constructor() {
        super();
    }
}

// Event names object - centralized location for all event names
// Grouped by emitter for better organization
export const events = {
    gameObject: {
        isUIChanged: "gameObject.isUIChanged",
        created: "gameObject.created",
    },
    cardDragManager: {
        dragStarted: "cardDragManager.dragStarted",
        dragCancelled: "cardDragManager.dragCancelled",
        cardUsed: "cardDragManager.cardUsed",
    },
    game: {
        gamePaused: "game.gamePaused",
        gameUnpaused: "game.gameUnpaused",
    },
    boostersMenu: {
        cardSelected: "boostersMenu.cardSelected",
    },
    manaMeter: {
        newValue: "manaMeter.newValue",
    },
    playerHand: {
        cardAdded: "playerHand.cardAdded",
    },
};

export const eventBus = new EventBus();

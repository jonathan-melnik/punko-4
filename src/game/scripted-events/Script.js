class Script {
    constructor(scene, id, completionChecks = [], delayToComplete = 0) {
        this.scene = scene;
        this.id = id;
        this.events = [];
        this.completionChecks = completionChecks;
        this.delayToComplete = delayToComplete;
    }

    addEvent(event) {
        this.events.push(event);
    }

    getEvents() {
        return this.events;
    }

    getEvent(index) {
        return this.events[index];
    }

    getEventCount() {
        return this.events.length;
    }

    async onCompletion() {
        throw new Error("onCompletion not implemented");
    }
}

export default Script;

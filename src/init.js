import startGame from "./game/main";

window.addEventListener("load", () => {
    try {
        startGame();
    } catch (error) {
        console.error("Error starting game:", error);
    }
});

// Also catch any unhandled errors
window.addEventListener("error", (event) => {
    console.error("Global error:", event.error);
});

window.addEventListener("unhandledrejection", (event) => {
    console.error("Unhandled promise rejection:", event.reason);
});

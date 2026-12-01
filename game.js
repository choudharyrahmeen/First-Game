import { SaveManager, createNewSave } from "./js/save-manager.js";
import { SettingsManager } from "./js/settings-manager.js";
import { UIManager } from "./js/ui-manager.js";

const menu = document.querySelector(".menu");
const continueButton = document.getElementById("continueBtn");
const saveManager = new SaveManager();
const settingsManager = new SettingsManager();
const ui = new UIManager();

let settings = settingsManager.load();
let currentGame = null;
let launching = false;
let launchToken = 0;
let exited = false;

function refreshContinueVisibility() {
    const available = saveManager.hasUnfinished();
    continueButton.hidden = !available;
    const summary = available ? saveManager.getSummary() : null;
    continueButton.title = summary
        ? `Resume in ${summary.room} · ${ui.formatTime(summary.elapsed)} · ${summary.difficulty}`
        : "";
}

function setMenuBusy(busy) {
    menu.inert = busy;
    menu.querySelectorAll("button").forEach((button) => {
        button.disabled = busy;
    });
}

function applySettings(nextSettings) {
    settings = settingsManager.save(nextSettings);
    currentGame?.applySettings(settings);
}

function handleReturnToMenu() {
    currentGame = null;
    ui.reset();
    menu.style.display = "";
    setMenuBusy(false);
    refreshContinueVisibility();
}

async function launchGame(mode) {
    if (launching || currentGame || exited) return;
    if (mode === "continue") {
        const saved = saveManager.load();
        if (!saved || saved.status !== "active") {
            refreshContinueVisibility();
            ui.notify("There is no unfinished game to continue.");
            return;
        }
    }

    launching = true;
    const token = ++launchToken;
    setMenuBusy(true);

    let snapshot;
    if (mode === "continue") {
        snapshot = saveManager.load();
    } else {
        if (saveManager.hasUnfinished()) {
            const confirmed = await ui.confirm({
                title: "REPLACE SAVED GAME?",
                message: "Starting a new game will replace your unfinished save. This cannot be undone.",
                confirmLabel: "START NEW GAME",
                cancelLabel: "KEEP MY SAVE",
                danger: true
            });
            if (!confirmed) {
                launching = false;
                setMenuBusy(false);
                return;
            }
        }
        const newSave = createNewSave(settings.difficulty);
        snapshot = saveManager.save(newSave) || newSave;
        refreshContinueVisibility();
    }

    ui.showLoading("Loading the 3D engine...");
    ui.setProgress(8, "Loading the 3D engine...");

    try {
        const { GameEngine } = await import("./js/game-engine.js");
        if (token !== launchToken) return;
        ui.setProgress(24, "Building the foyer...");

        const engine = new GameEngine({
            ui,
            saveManager,
            settings,
            onProgress: (progress, label) => ui.setProgress(progress, label),
            onSaveStateChange: refreshContinueVisibility,
            onSettingsChange: applySettings,
            onMenu: handleReturnToMenu
        });
        currentGame = engine;
        await engine.initialize(snapshot);
        if (token !== launchToken) {
            engine.dispose();
            return;
        }
        menu.style.display = "none";
        ui.hideLoading();
        setMenuBusy(false);
        if (saveManager.lastError) ui.notify(saveManager.lastError, 5200);
    } catch (error) {
        console.error("BEHIND THE DARK failed to start:", error);
        currentGame?.dispose();
        currentGame = null;
        setMenuBusy(false);
        ui.showError(
            "The 3D engine could not start. Make sure you are using a modern browser with WebGL enabled and that the project files loaded correctly.",
            {
                retry: () => launchGame(mode),
                menu: () => {
                    ui.reset();
                    menu.style.display = "";
                    refreshContinueVisibility();
                }
            }
        );
    } finally {
        if (token === launchToken) launching = false;
    }
}

async function startGame() {
    await launchGame("new");
}

async function continueGame() {
    await launchGame("continue");
}

function openSettings() {
    if (currentGame) {
        currentGame.pause();
        currentGame.openSettings();
        return;
    }
    ui.openSettings(settings, applySettings);
}

async function exitGame() {
    if (exited) return;
    if (currentGame) {
        const confirmed = await ui.confirm({
            title: "LEAVE THE HOUSE?",
            message: "Your progress will be saved before you leave.",
            confirmLabel: "SAVE & EXIT",
            cancelLabel: "STAY",
            danger: true
        });
        if (!confirmed) return;
        const saved = currentGame.saveNow();
        if (!saved) {
            ui.notify(saveManager.lastError || "The game could not be saved. Stay in the house and try again.", 5200);
            return;
        }
        currentGame.dispose();
        currentGame = null;
    }
    exited = true;
    ui.reset();
    menu.innerHTML = "<h1>THANK YOU!</h1><p>You can close this tab now.</p>";
}

window.startGame = startGame;
window.continueGame = continueGame;
window.openSettings = openSettings;
window.exitGame = exitGame;

saveManager.subscribe(refreshContinueVisibility);
window.addEventListener("storage", refreshContinueVisibility);
window.addEventListener("pagehide", () => currentGame?.saveNow());
window.addEventListener("beforeunload", () => currentGame?.saveNow());

refreshContinueVisibility();
if (saveManager.lastError) ui.notify(saveManager.lastError, 5200);

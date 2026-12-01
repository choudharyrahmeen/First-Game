import { DAY_DESCRIPTIONS, DAY_TITLES } from "./progression.js";

const formatTime = (seconds) => {
    const total = Math.max(0, Math.floor(seconds));
    return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};

export class UIManager {
    constructor() {
        this.root = document.createElement("div");
        this.root.id = "game-ui";
        this.root.hidden = true;
        this.root.innerHTML = `
            <div id="loading-screen" class="overlay loading-overlay" hidden>
                <img class="brand-logo loading-brand" src="./assets/behind-the-dark.svg" alt="BEHIND THE DARK" width="1000" height="150">
                <h2>ENTERING THE HOUSE</h2>
                <p id="loading-label">Preparing the darkness...</p>
                <div class="progress-track"><div id="loading-progress" class="progress-fill"></div></div>
                <span id="loading-percent">0%</span>
            </div>

            <div id="area-loading" hidden>LOADING AREA...</div>
            <div id="game-toast" role="status" hidden></div>
            <div id="scare-flash" aria-hidden="true" hidden></div>

            <div id="hud" hidden>
                <div id="objective-panel" class="hud-panel">
                    <span class="hud-label">CURRENT OBJECTIVE</span>
                    <strong id="objective-text">Find a way out.</strong>
                    <span id="clue-text">Torn notes: 0 / 5</span>
                </div>
                <div id="day-panel" class="hud-panel">
                    <span class="hud-label">SURVIVAL</span>
                    <strong id="day-text">DAY 1 / 4</strong>
                    <span id="day-title">THE FIRST LOCK</span>
                    <span id="lives-text">LIVES 3 / 3</span>
                </div>
                <div id="flashlight-panel" class="hud-panel">
                    <span class="hud-label">FLASHLIGHT <kbd>F</kbd></span>
                    <strong id="flashlight-state">OFF</strong>
                    <div class="battery-track"><div id="battery-fill"></div></div>
                    <span id="battery-text">100%</span>
                </div>
                <div id="inventory-panel" class="hud-panel">
                    <span class="hud-label">INVENTORY</span>
                    <span id="inventory-keys">KEYS 0 / 5</span>
                    <span id="inventory-clues">NOTES 0 / 5</span>
                    <span id="inventory-books">BOOKS 0 / 5</span>
                    <span id="inventory-batteries">BATTERIES 0</span>
                </div>
                <div id="vitals-panel" class="hud-panel">
                    <span class="hud-label">CONDITION <kbd>SHIFT</kbd></span>
                    <div class="stamina-track"><div id="stamina-fill"></div></div>
                    <span id="stamina-text">STAMINA 100%</span>
                    <div class="threat-track"><div id="threat-fill"></div></div>
                    <span id="threat-text">THE HOUSE IS QUIET</span>
                </div>
                <div id="difficulty-badge" class="hud-panel">MEDIUM</div>
                <div id="crosshair"></div>
                <div id="hiding-indicator" hidden><span class="eyebrow">CONCEALED</span><strong id="hiding-name"></strong><span>Stay quiet. Press <kbd>E</kbd> to leave.</span></div>
                <div id="interaction-hint" hidden><kbd>E</kbd><span></span></div>
                <div id="control-strip">WASD MOVE · SHIFT SPRINT · CTRL CROUCH · F LIGHT · E INTERACT · Q DROP BATTERY · ESC PAUSE</div>
                <div id="touch-controls" hidden>
                    <div id="touch-look-zone" aria-label="Drag to look around"></div>
                    <div id="touch-move-zone" aria-label="Movement joystick"><div id="touch-stick"></div></div>
                    <button id="touch-sprint" class="touch-button" aria-label="Hold to sprint">RUN</button>
                    <button id="touch-crouch" class="touch-button" aria-label="Hold to crouch">CROUCH</button>
                    <button id="touch-light" class="touch-button" aria-label="Toggle flashlight">LIGHT</button>
                    <button id="touch-interact" class="touch-button" aria-label="Interact">USE</button>
                    <button id="touch-pause" class="touch-button" aria-label="Pause game">PAUSE</button>
                </div>
            </div>

            <div id="click-to-play" class="overlay centered-overlay" hidden>
                <div class="dialog compact-dialog">
                    <img class="brand-logo entry-brand" src="./assets/behind-the-dark.svg" alt="BEHIND THE DARK" width="1000" height="150">
                    <span class="eyebrow">THE HOUSE IS WAITING</span>
                    <h2>CLICK TO ENTER</h2>
                    <p>Your mouse will be captured. Press Escape at any time to pause and release it.</p>
                    <button id="enter-button" class="primary-button">ENTER THE DARK</button>
                    <div class="controls-grid">
                        <span><kbd>WASD</kbd> Move</span>
                        <span><kbd>SHIFT</kbd> Sprint</span>
                        <span><kbd>CTRL</kbd> Crouch</span>
                        <span><kbd>F</kbd> Flashlight</span>
                        <span><kbd>E</kbd> Interact</span>
                        <span><kbd>ESC</kbd> Pause</span>
                    </div>
                </div>
            </div>

            <div id="pause-screen" class="overlay centered-overlay" hidden>
                <div class="dialog">
                    <img class="brand-logo pause-brand" src="./assets/behind-the-dark.svg" alt="BEHIND THE DARK" width="1000" height="150">
                    <span class="eyebrow">GAME PAUSED</span>
                    <h2>BEHIND THE DARK</h2>
                    <p id="pause-summary">Progress saved.</p>
                    <div class="dialog-actions">
                        <button id="resume-button" class="primary-button">RESUME</button>
                        <button id="pause-settings-button">SETTINGS</button>
                        <button id="pause-menu-button">SAVE & MAIN MENU</button>
                        <button id="pause-exit-button" class="danger-button">EXIT GAME</button>
                    </div>
                </div>
            </div>

            <div id="settings-screen" class="overlay centered-overlay" hidden>
                <div class="dialog settings-dialog">
                    <span class="eyebrow">PREFERENCES</span>
                    <h2>SETTINGS</h2>
                    <label class="setting-row">
                        <span>Graphics quality</span>
                        <select id="graphics-setting">
                            <option value="low">Low</option>
                            <option value="medium">Medium</option>
                            <option value="high">High</option>
                        </select>
                    </label>
                    <label class="setting-row">
                        <span>Difficulty</span>
                        <select id="difficulty-setting">
                            <option value="easy">Easy — more time to react</option>
                            <option value="medium">Medium — balanced horror</option>
                            <option value="hard">Hard — relentless creature</option>
                        </select>
                    </label>
                    <label class="setting-row range-row">
                        <span>Mouse sensitivity <output id="sensitivity-output"></output></span>
                        <input id="sensitivity-setting" type="range" min="0.25" max="2" step="0.05">
                    </label>
                    <label class="setting-row range-row">
                        <span>Flashlight brightness <output id="brightness-output"></output></span>
                        <input id="brightness-setting" type="range" min="0.6" max="1.5" step="0.05">
                    </label>
                    <label class="setting-row range-row">
                        <span>Master volume <output id="volume-output"></output></span>
                        <input id="volume-setting" type="range" min="0" max="1" step="0.05">
                    </label>
                    <p class="settings-note">Difficulty changes creature speed, hearing, reaction time, stamina, battery drain, and suspense. Low graphics disables dynamic shadows.</p>
                    <div class="dialog-actions horizontal-actions">
                        <button id="settings-close-button">BACK</button>
                        <button id="settings-apply-button" class="primary-button">APPLY</button>
                    </div>
                </div>
            </div>

            <div id="confirm-screen" class="overlay centered-overlay" hidden>
                <div class="dialog compact-dialog">
                    <span class="eyebrow">CONFIRM ACTION</span>
                    <h2 id="confirm-title">REPLACE SAVED GAME?</h2>
                    <p id="confirm-message"></p>
                    <div class="dialog-actions horizontal-actions">
                        <button id="confirm-cancel-button">CANCEL</button>
                        <button id="confirm-accept-button" class="danger-button">REPLACE SAVE</button>
                    </div>
                </div>
            </div>

            <div id="note-screen" class="overlay centered-overlay" hidden>
                <article class="dialog note-dialog">
                    <span id="note-eyebrow" class="eyebrow">FOUND IN THE HOUSE</span>
                    <h2 id="note-title"></h2>
                    <p id="note-body"></p>
                    <button id="note-close-button" class="primary-button">PUT IT DOWN</button>
                </article>
            </div>

            <div id="cabinet-screen" class="overlay centered-overlay" hidden>
                <article class="dialog cabinet-dialog">
                    <span class="eyebrow">COMBINATION LOCK</span>
                    <h2 id="cabinet-title">Archive Cabinet</h2>
                    <p id="cabinet-feedback">Three digits. A wrong code makes the mechanism click.</p>
                    <output id="cabinet-code" aria-live="polite">_ _ _</output>
                    <div id="cabinet-keypad" class="cabinet-keypad">
                        <button data-digit="1">1</button><button data-digit="2">2</button><button data-digit="3">3</button>
                        <button data-digit="4">4</button><button data-digit="5">5</button><button data-digit="6">6</button>
                        <button data-digit="7">7</button><button data-digit="8">8</button><button data-digit="9">9</button>
                        <button id="cabinet-clear">CLEAR</button><button data-digit="0">0</button><button id="cabinet-submit">ENTER</button>
                    </div>
                    <button id="cabinet-close" class="text-button">STEP AWAY</button>
                </article>
            </div>

            <div id="sequence-screen" class="overlay centered-overlay" hidden>
                <article class="dialog cabinet-dialog">
                    <span class="eyebrow">HIDDEN MECHANISM</span>
                    <h2 id="sequence-title">Portrait Gallery Bookshelf</h2>
                    <p id="sequence-feedback">Three volumes must be returned to their marks.</p>
                    <output id="sequence-code" aria-live="polite">_ _ _</output>
                    <div id="sequence-options" class="sequence-options"></div>
                    <div class="dialog-actions horizontal-actions">
                        <button id="sequence-back">BACK</button>
                        <button id="sequence-submit" class="primary-button">SET MECHANISM</button>
                    </div>
                    <button id="sequence-close" class="text-button">STEP AWAY</button>
                </article>
            </div>

            <div id="death-screen" class="overlay death-screen" hidden>
                <div class="death-content">
                    <img class="brand-logo death-brand" src="./assets/behind-the-dark.svg" alt="BEHIND THE DARK" width="1000" height="150">
                    <span class="eyebrow">A LIFE IS TAKEN</span>
                    <h2>THE DARK CLOSES IN</h2>
                    <div class="death-rule"></div>
                </div>
            </div>

            <div id="day-transition" class="overlay centered-overlay day-transition" hidden>
                <article class="dialog day-dialog">
                    <img class="brand-logo transition-brand" src="./assets/behind-the-dark.svg" alt="BEHIND THE DARK" width="1000" height="150">
                    <span class="eyebrow">THE HOUSE REMEMBERS</span>
                    <h2 id="transition-day">DAY 2</h2>
                    <h3 id="transition-title">BELOW THE HOUSE</h3>
                    <p id="transition-description"></p>
                    <span class="transition-rule">Keys, notes, books, and unlocked doors are retained.</span>
                    <button id="transition-continue" class="primary-button">FACE THE NEXT DAY</button>
                </article>
            </div>

            <div id="end-screen" class="overlay centered-overlay" hidden>
                <div class="dialog end-dialog">
                    <img class="brand-logo end-brand" src="./assets/behind-the-dark.svg" alt="BEHIND THE DARK" width="1000" height="150">
                    <span id="end-eyebrow" class="eyebrow"></span>
                    <h2 id="end-title"></h2>
                    <p id="end-description"></p>
                    <div id="end-stats" class="end-stats"></div>
                    <div id="end-actions" class="dialog-actions"></div>
                </div>
            </div>

            <div id="error-screen" class="overlay centered-overlay" hidden>
                <div class="dialog compact-dialog">
                    <span class="eyebrow">LOADING PROBLEM</span>
                    <h2>THE DARKNESS DID NOT LOAD</h2>
                    <p id="error-message"></p>
                    <div class="dialog-actions horizontal-actions">
                        <button id="error-menu-button">MAIN MENU</button>
                        <button id="error-retry-button" class="primary-button">RETRY</button>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(this.root);

        this.loadingScreen = this.root.querySelector("#loading-screen");
        this.loadingLabel = this.root.querySelector("#loading-label");
        this.loadingProgress = this.root.querySelector("#loading-progress");
        this.loadingPercent = this.root.querySelector("#loading-percent");
        this.hud = this.root.querySelector("#hud");
        this.objectiveText = this.root.querySelector("#objective-text");
        this.clueText = this.root.querySelector("#clue-text");
        this.dayText = this.root.querySelector("#day-text");
        this.dayTitle = this.root.querySelector("#day-title");
        this.livesText = this.root.querySelector("#lives-text");
        this.hidingIndicator = this.root.querySelector("#hiding-indicator");
        this.hidingName = this.root.querySelector("#hiding-name");
        this.flashlightPanel = this.root.querySelector("#flashlight-panel");
        this.flashlightState = this.root.querySelector("#flashlight-state");
        this.batteryFill = this.root.querySelector("#battery-fill");
        this.batteryText = this.root.querySelector("#battery-text");
        this.inventoryKeys = this.root.querySelector("#inventory-keys");
        this.inventoryClues = this.root.querySelector("#inventory-clues");
        this.inventoryBooks = this.root.querySelector("#inventory-books");
        this.inventoryBatteries = this.root.querySelector("#inventory-batteries");
        this.staminaFill = this.root.querySelector("#stamina-fill");
        this.staminaText = this.root.querySelector("#stamina-text");
        this.threatFill = this.root.querySelector("#threat-fill");
        this.threatText = this.root.querySelector("#threat-text");
        this.difficultyBadge = this.root.querySelector("#difficulty-badge");
        this.touchControls = this.root.querySelector("#touch-controls");
        this.interactionHint = this.root.querySelector("#interaction-hint");
        this.interactionHintText = this.interactionHint.querySelector("span");
        this.areaLoading = this.root.querySelector("#area-loading");
        this.toast = this.root.querySelector("#game-toast");
        this.scareFlash = this.root.querySelector("#scare-flash");
        this.clickToPlay = this.root.querySelector("#click-to-play");
        this.pauseScreen = this.root.querySelector("#pause-screen");
        this.pauseSummary = this.root.querySelector("#pause-summary");
        this.settingsScreen = this.root.querySelector("#settings-screen");
        this.confirmScreen = this.root.querySelector("#confirm-screen");
        this.noteScreen = this.root.querySelector("#note-screen");
        this.cabinetScreen = this.root.querySelector("#cabinet-screen");
        this.sequenceScreen = this.root.querySelector("#sequence-screen");
        this.deathScreen = this.root.querySelector("#death-screen");
        this.dayTransition = this.root.querySelector("#day-transition");
        this.endScreen = this.root.querySelector("#end-screen");
        this.errorScreen = this.root.querySelector("#error-screen");

        this.toastTimer = null;
        this.areaTimer = null;
        this.scareTimer = null;
        this.confirmResolver = null;
        this.noteClose = null;
        this.cabinetSubmit = null;
        this.cabinetClose = null;
        this.cabinetCode = "";
        this.sequenceCode = [];
        this.sequenceSubmit = null;
        this.sequenceClose = null;
        this.deathTimer = null;
        this.dayContinue = null;
        this.day = 1;
        this.lives = 3;
        this.settingsClose = null;
        this.enterCallback = null;
        this.lastHint = "";
        this.lastBattery = -1;
        this.lastFlashOn = null;
        this.lastLivesRendered = null;
        this.lastKeys = -1;
        this.lastClues = -1;
        this.lastBooks = -1;
        this.lastBatteries = -1;
        this.lastStamina = -1;
        this.lastThreat = -1;
        this.lastStage = "";
        this.touchMode = false;
        this.touchAbort = new AbortController();

        this.root.querySelector("#enter-button").addEventListener("click", () => this.enterCallback?.());
        this.root.querySelector("#resume-button").addEventListener("click", () => this.pauseActions?.resume?.());
        this.root.querySelector("#pause-settings-button").addEventListener("click", () => this.pauseActions?.settings?.());
        this.root.querySelector("#pause-menu-button").addEventListener("click", () => this.pauseActions?.menu?.());
        this.root.querySelector("#pause-exit-button").addEventListener("click", () => this.pauseActions?.exit?.());
        this.root.querySelector("#confirm-cancel-button").addEventListener("click", () => this.resolveConfirm(false));
        this.root.querySelector("#confirm-accept-button").addEventListener("click", () => this.resolveConfirm(true));
        this.root.querySelector("#note-close-button").addEventListener("click", () => this.noteClose?.());
        this.root.querySelectorAll("[data-digit]").forEach((button) => {
            button.addEventListener("click", () => this.appendCabinetDigit(button.dataset.digit));
        });
        this.root.querySelector("#cabinet-clear").addEventListener("click", () => this.setCabinetCode(""));
        this.root.querySelector("#cabinet-submit").addEventListener("click", () => this.cabinetSubmit?.(this.cabinetCode));
        this.root.querySelector("#cabinet-close").addEventListener("click", () => this.cabinetClose?.());
        this.root.querySelector("#sequence-back").addEventListener("click", () => {
            this.sequenceCode.pop();
            this.renderSequenceCode();
        });
        this.root.querySelector("#sequence-submit").addEventListener("click", () => this.sequenceSubmit?.([...this.sequenceCode]));
        this.root.querySelector("#sequence-close").addEventListener("click", () => this.sequenceClose?.());
        this.root.querySelector("#transition-continue").addEventListener("click", () => this.dayContinue?.());
        this.root.querySelector("#settings-close-button").addEventListener("click", () => this.closeSettings());
        this.root.querySelector("#settings-apply-button").addEventListener("click", () => {
            const settings = {
                graphics: this.root.querySelector("#graphics-setting").value,
                sensitivity: Number(this.root.querySelector("#sensitivity-setting").value),
                flashlightBrightness: Number(this.root.querySelector("#brightness-setting").value),
                volume: Number(this.root.querySelector("#volume-setting").value),
                difficulty: this.root.querySelector("#difficulty-setting").value
            };
            this.hide(this.settingsScreen);
            const callback = this.settingsApply;
            this.settingsApply = null;
            this.settingsClose = null;
            callback?.(settings);
        });
        this.root.querySelector("#error-menu-button").addEventListener("click", () => this.errorActions?.menu?.());
        this.root.querySelector("#error-retry-button").addEventListener("click", () => this.errorActions?.retry?.());

        this.keyHandler = (event) => {
            if (!this.sequenceScreen.hidden) {
                if (event.code === "Backspace" || event.code === "Delete") {
                    event.preventDefault();
                    this.sequenceCode.pop();
                    this.renderSequenceCode();
                } else if (event.code === "Enter") {
                    event.preventDefault();
                    this.sequenceSubmit?.([...this.sequenceCode]);
                }
            }
            if (!this.cabinetScreen.hidden) {
                if (/^Digit[0-9]$/.test(event.code) || /^Numpad[0-9]$/.test(event.code)) {
                    event.preventDefault();
                    this.appendCabinetDigit(event.code.slice(-1));
                } else if (event.code === "Backspace" || event.code === "Delete") {
                    event.preventDefault();
                    this.setCabinetCode(this.cabinetCode.slice(0, -1));
                } else if (event.code === "Enter") {
                    event.preventDefault();
                    this.cabinetSubmit?.(this.cabinetCode);
                }
            }
            if (event.code !== "Escape") return;
            if (!this.confirmScreen.hidden) {
                event.preventDefault();
                this.resolveConfirm(false);
            } else if (!this.cabinetScreen.hidden) {
                event.preventDefault();
                this.cabinetClose?.();
            } else if (!this.sequenceScreen.hidden) {
                event.preventDefault();
                this.sequenceClose?.();
            } else if (!this.noteScreen.hidden) {
                event.preventDefault();
                this.noteClose?.();
            } else if (!this.settingsScreen.hidden) {
                event.preventDefault();
                this.closeSettings();
            }
        };
        document.addEventListener("keydown", this.keyHandler);
    }

    hide(element) {
        element.hidden = true;
    }

    show(element) {
        this.root.hidden = false;
        element.hidden = false;
    }

    showLoading(label = "Preparing the darkness...") {
        this.reset();
        this.show(this.loadingScreen);
        this.setProgress(0, label);
    }

    setProgress(value, label) {
        const percent = Math.max(0, Math.min(100, Math.round(value)));
        this.loadingProgress.style.width = `${percent}%`;
        this.loadingPercent.textContent = `${percent}%`;
        if (label) this.loadingLabel.textContent = label;
    }

    hideLoading() {
        this.hide(this.loadingScreen);
    }

    showHUD() {
        this.show(this.hud);
    }

    setObjective(text, clues) {
        this.objectiveText.textContent = text;
        this.clueText.textContent = `Torn notes: ${clues} / 5`;
    }

    setDay(day) {
        this.day = Math.max(1, Math.min(4, day));
        this.dayText.textContent = `DAY ${this.day} / 4`;
        this.dayTitle.textContent = DAY_TITLES[this.day - 1];
    }

    setLives(lives) {
        this.lives = Math.max(0, Math.min(3, Math.floor(lives)));
        if (this.lives === this.lastLivesRendered) return;
        this.lastLivesRendered = this.lives;
        this.livesText.textContent = `LIVES ${this.lives} / 3`;
    }

    setHiding(spot) {
        this.hide(this.interactionHint);
        this.hidingIndicator.hidden = !spot;
        if (spot) this.hidingName.textContent = spot.name;
    }

    setFlashlight(on, battery) {
        if (on !== this.lastFlashOn) {
            this.lastFlashOn = on;
            this.flashlightState.textContent = on ? "ON" : "OFF";
            this.flashlightPanel.classList.toggle("flashlight-on", on);
        }
        const rounded = Math.max(0, Math.round(battery));
        if (rounded !== this.lastBattery) {
            this.batteryFill.style.width = `${rounded}%`;
            this.batteryText.textContent = `${rounded}%`;
            this.batteryFill.classList.toggle("battery-low", rounded <= 20);
            this.lastBattery = rounded;
        }
    }

    setInventory(inventory) {
        const keys = inventory.keys.length;
        const clues = inventory.clues.length;
        const books = inventory.books?.length || 0;
        const batteries = inventory.batteries;
        if (keys === this.lastKeys && clues === this.lastClues && books === this.lastBooks && batteries === this.lastBatteries) return;
        this.lastKeys = keys;
        this.lastClues = clues;
        this.lastBooks = books;
        this.lastBatteries = batteries;
        this.inventoryKeys.textContent = `KEYS ${keys} / 5`;
        this.inventoryClues.textContent = `NOTES ${clues} / 5`;
        this.inventoryBooks.textContent = `BOOKS ${books} / 5`;
        this.inventoryBatteries.textContent = `BATTERIES ${batteries}`;
    }

    setVitals(stamina, exhausted, threat, stage) {
        const roundedStamina = Math.max(0, Math.min(100, Math.round(stamina)));
        if (roundedStamina !== this.lastStamina || exhausted !== this.vitalsExhausted) {
            this.staminaFill.style.width = `${roundedStamina}%`;
            this.staminaText.textContent = exhausted ? "EXHAUSTED — RECOVERING" : `STAMINA ${roundedStamina}%`;
            this.staminaFill.classList.toggle("stamina-low", roundedStamina <= 20 || exhausted);
            this.lastStamina = roundedStamina;
            this.vitalsExhausted = exhausted;
        }
        const roundedThreat = Math.max(0, Math.min(100, Math.round(threat * 100)));
        if (roundedThreat !== this.lastThreat) {
            this.threatFill.style.width = `${roundedThreat}%`;
            this.lastThreat = roundedThreat;
        }
        if (stage !== this.lastStage) {
            const labels = {
                calm: "THE HOUSE IS QUIET",
                distant: "SOMETHING IS FAR AWAY",
                unease: "YOU ARE NOT ALONE",
                presence: "IT IS CLOSE",
                imminent: "DO NOT LET IT FIND YOU",
                encounter: "IT HAS FOUND YOU"
            };
            this.threatText.textContent = labels[stage] || labels.calm;
            this.threatText.classList.toggle("threat-high", threat >= 0.65);
            this.lastStage = stage;
        }
    }

    setDifficulty(difficulty) {
        this.difficultyBadge.textContent = String(difficulty).toUpperCase();
    }

    setTouchMode(enabled) {
        this.touchMode = enabled;
        this.touchControls.hidden = !enabled;
        this.root.classList.toggle("touch-mode", enabled);
        const description = this.clickToPlay.querySelector("p");
        if (description) {
            description.textContent = enabled
                ? "Use the left stick to move, drag the right side to look, and use the action buttons. You can pause at any time."
                : "Your mouse will be captured. Press Escape at any time to pause and release it.";
        }
    }

    attachTouchControls(player, actions = {}) {
        this.touchAbort.abort();
        this.touchAbort = new AbortController();
        const signal = this.touchAbort.signal;
        const moveZone = this.root.querySelector("#touch-move-zone");
        const stick = this.root.querySelector("#touch-stick");
        const lookZone = this.root.querySelector("#touch-look-zone");
        let movePointer = null;
        let lookPointer = null;
        let lookX = 0;
        let lookY = 0;

        const resetMove = () => {
            movePointer = null;
            stick.style.transform = "translate(0px, 0px)";
            player.setTouchMove(0, 0);
        };
        const updateMove = (event) => {
            const rect = moveZone.getBoundingClientRect();
            const radius = Math.max(28, rect.width * 0.32);
            let x = event.clientX - rect.left - rect.width / 2;
            let y = event.clientY - rect.top - rect.height / 2;
            const length = Math.hypot(x, y);
            if (length > radius) {
                x = x / length * radius;
                y = y / length * radius;
            }
            stick.style.transform = `translate(${x}px, ${y}px)`;
            player.setTouchMove(x / radius, -y / radius);
        };
        moveZone.addEventListener("pointerdown", (event) => {
            event.preventDefault();
            movePointer = event.pointerId;
            moveZone.setPointerCapture(event.pointerId);
            updateMove(event);
        }, { signal });
        moveZone.addEventListener("pointermove", (event) => {
            if (event.pointerId !== movePointer) return;
            event.preventDefault();
            updateMove(event);
        }, { signal });
        moveZone.addEventListener("pointerup", (event) => {
            if (event.pointerId !== movePointer) return;
            resetMove();
        }, { signal });
        moveZone.addEventListener("pointercancel", resetMove, { signal });

        lookZone.addEventListener("pointerdown", (event) => {
            event.preventDefault();
            lookPointer = event.pointerId;
            lookX = event.clientX;
            lookY = event.clientY;
            lookZone.setPointerCapture(event.pointerId);
        }, { signal });
        lookZone.addEventListener("pointermove", (event) => {
            if (event.pointerId !== lookPointer) return;
            event.preventDefault();
            player.addLook(event.clientX - lookX, event.clientY - lookY);
            lookX = event.clientX;
            lookY = event.clientY;
        }, { signal });
        const endLook = (event) => {
            if (event.pointerId === lookPointer) lookPointer = null;
        };
        lookZone.addEventListener("pointerup", endLook, { signal });
        lookZone.addEventListener("pointercancel", endLook, { signal });

        const bindHold = (selector, callback) => {
            const button = this.root.querySelector(selector);
            button.addEventListener("pointerdown", (event) => {
                event.preventDefault();
                button.setPointerCapture(event.pointerId);
                button.classList.add("pressed");
                callback(true);
            }, { signal });
            const release = () => {
                button.classList.remove("pressed");
                callback(false);
            };
            button.addEventListener("pointerup", release, { signal });
            button.addEventListener("pointercancel", release, { signal });
            button.addEventListener("lostpointercapture", release, { signal });
        };
        bindHold("#touch-sprint", (active) => player.setTouchSprint(active));
        bindHold("#touch-crouch", (active) => player.setTouchCrouch(active));
        [["#touch-light", "light"], ["#touch-interact", "interact"], ["#touch-pause", "pause"]].forEach(([selector, action]) => {
            this.root.querySelector(selector).addEventListener("click", (event) => {
                event.preventDefault();
                actions[action]?.();
            }, { signal });
        });
    }

    setHint(text) {
        if (text === this.lastHint) return;
        this.lastHint = text;
        this.hide(this.interactionHint);
        if (!text) return;
        this.interactionHintText.textContent = text;
        this.show(this.interactionHint);
    }

    showAreaLoading(label) {
        clearTimeout(this.areaTimer);
        this.areaLoading.textContent = label;
        this.show(this.areaLoading);
        this.areaTimer = setTimeout(() => this.hide(this.areaLoading), 2200);
    }

    notify(message, duration = 3200) {
        clearTimeout(this.toastTimer);
        this.toast.textContent = message;
        this.show(this.toast);
        this.toastTimer = setTimeout(() => this.hide(this.toast), duration);
    }

    flashJumpscare() {
        clearTimeout(this.scareTimer);
        this.scareFlash.hidden = false;
        this.scareFlash.classList.remove("scare-active");
        void this.scareFlash.offsetWidth;
        this.scareFlash.classList.add("scare-active");
        this.scareTimer = setTimeout(() => {
            this.scareFlash.classList.remove("scare-active");
            this.hide(this.scareFlash);
        }, 420);
    }

    showClickToPlay(callback, touchMode = this.touchMode) {
        this.setTouchMode(touchMode);
        this.enterCallback = callback;
        this.show(this.clickToPlay);
    }

    hideClickToPlay() {
        this.hide(this.clickToPlay);
    }

    showPause(actions, summary = null) {
        this.pauseActions = actions;
        if (summary) this.pauseSummary.textContent = summary;
        this.show(this.pauseScreen);
    }

    hidePause() {
        this.hide(this.pauseScreen);
    }

    openSettings(settings, onApply, onClose = null) {
        this.settingsApply = onApply;
        this.settingsClose = onClose;
        const graphics = this.root.querySelector("#graphics-setting");
        const difficulty = this.root.querySelector("#difficulty-setting");
        const sensitivity = this.root.querySelector("#sensitivity-setting");
        const brightness = this.root.querySelector("#brightness-setting");
        const volume = this.root.querySelector("#volume-setting");
        graphics.value = settings.graphics;
        difficulty.value = settings.difficulty;
        sensitivity.value = settings.sensitivity;
        brightness.value = settings.flashlightBrightness ?? 1;
        volume.value = settings.volume;
        this.root.querySelector("#sensitivity-output").textContent = settings.sensitivity.toFixed(2);
        this.root.querySelector("#brightness-output").textContent = `${Math.round((settings.flashlightBrightness ?? 1) * 100)}%`;
        this.root.querySelector("#volume-output").textContent = `${Math.round(settings.volume * 100)}%`;
        sensitivity.oninput = () => {
            this.root.querySelector("#sensitivity-output").textContent = Number(sensitivity.value).toFixed(2);
        };
        brightness.oninput = () => {
            this.root.querySelector("#brightness-output").textContent = `${Math.round(Number(brightness.value) * 100)}%`;
        };
        volume.oninput = () => {
            this.root.querySelector("#volume-output").textContent = `${Math.round(Number(volume.value) * 100)}%`;
        };
        this.show(this.settingsScreen);
        graphics.focus();
    }

    closeSettings() {
        this.hide(this.settingsScreen);
        const callback = this.settingsClose;
        this.settingsClose = null;
        callback?.();
    }

    confirm({ title, message, confirmLabel = "CONFIRM", cancelLabel = "CANCEL", danger = false }) {
        this.resolveConfirm(false);
        this.root.querySelector("#confirm-title").textContent = title;
        this.root.querySelector("#confirm-message").textContent = message;
        const accept = this.root.querySelector("#confirm-accept-button");
        accept.textContent = confirmLabel;
        accept.classList.toggle("danger-button", danger);
        this.root.querySelector("#confirm-cancel-button").textContent = cancelLabel;
        this.show(this.confirmScreen);
        return new Promise((resolve) => {
            this.confirmResolver = resolve;
            this.root.querySelector("#confirm-cancel-button").focus();
        });
    }

    resolveConfirm(result) {
        if (!this.confirmResolver) return;
        this.hide(this.confirmScreen);
        const resolve = this.confirmResolver;
        this.confirmResolver = null;
        resolve(result);
    }

    showNote(note, onClose) {
        this.root.querySelector("#note-eyebrow").textContent = note.type === "book" ? "SURVIVAL COLLECTION" : "FOUND IN THE HOUSE";
        this.root.querySelector("#note-title").textContent = note.title;
        this.root.querySelector("#note-body").textContent = note.description;
        this.root.querySelector("#note-close-button").textContent = note.type === "book" ? "CLOSE BOOK" : "PUT IT DOWN";
        this.noteClose = onClose;
        this.show(this.noteScreen);
        this.root.querySelector("#note-close-button").focus();
    }

    hideNote() {
        this.hide(this.noteScreen);
        this.noteClose = null;
    }

    showCabinet(cabinet, onSubmit, onClose) {
        this.cabinetSubmit = onSubmit;
        this.cabinetClose = onClose;
        this.root.querySelector("#cabinet-title").textContent = cabinet.name;
        this.setCabinetMessage("Three digits. A wrong code makes the mechanism click.");
        this.setCabinetCode("");
        this.show(this.cabinetScreen);
        this.root.querySelector("#cabinet-close").focus();
    }

    appendCabinetDigit(digit) {
        if (this.cabinetCode.length >= 3) return;
        this.setCabinetCode(this.cabinetCode + digit);
    }

    setCabinetCode(code) {
        this.cabinetCode = String(code).replace(/\D/g, "").slice(0, 3);
        this.root.querySelector("#cabinet-code").textContent = this.cabinetCode.padEnd(3, "_").split("").join(" ");
    }

    setCabinetMessage(message) {
        this.root.querySelector("#cabinet-feedback").textContent = message;
    }

    hideCabinet() {
        this.hide(this.cabinetScreen);
        this.cabinetSubmit = null;
        this.cabinetClose = null;
        this.cabinetCode = "";
    }

    showSequence(puzzle, onSubmit, onClose) {
        this.sequenceSubmit = onSubmit;
        this.sequenceClose = onClose;
        this.sequenceCode = [];
        this.root.querySelector("#sequence-title").textContent = puzzle.name;
        this.root.querySelector("#sequence-feedback").textContent = puzzle.prompt;
        const optionsContainer = this.root.querySelector("#sequence-options");
        optionsContainer.replaceChildren();
        puzzle.options.forEach((option) => {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = option;
            button.addEventListener("click", () => {
                if (this.sequenceCode.length >= puzzle.answer.length) return;
                this.sequenceCode.push(option);
                this.renderSequenceCode();
            });
            optionsContainer.appendChild(button);
        });
        this.renderSequenceCode();
        this.show(this.sequenceScreen);
        this.root.querySelector("#sequence-close").focus();
    }

    renderSequenceCode() {
        const length = this.sequenceCode.length;
        const slots = Math.max(3, length);
        this.root.querySelector("#sequence-code").textContent = Array.from(
            { length: slots },
            (_unused, index) => this.sequenceCode[index] || "_"
        ).join("  ");
        this.root.querySelectorAll("#sequence-options button").forEach((button, index) => {
            button.disabled = length >= slots && index < this.sequenceCode.length;
        });
    }

    setSequenceMessage(message) {
        this.root.querySelector("#sequence-feedback").textContent = message;
    }

    hideSequence() {
        this.hide(this.sequenceScreen);
        this.sequenceSubmit = null;
        this.sequenceClose = null;
        this.sequenceCode = [];
    }

    showDeath(onComplete) {
        clearTimeout(this.deathTimer);
        this.show(this.deathScreen);
        this.deathTimer = setTimeout(() => {
            this.hide(this.deathScreen);
            this.deathTimer = null;
            onComplete?.();
        }, 2600);
    }

    hideDeath() {
        clearTimeout(this.deathTimer);
        this.deathTimer = null;
        this.hide(this.deathScreen);
    }

    showDayTransition(day, onContinue) {
        this.root.querySelector("#transition-day").textContent = `DAY ${day}`;
        this.root.querySelector("#transition-title").textContent = DAY_TITLES[day - 1];
        this.root.querySelector("#transition-description").textContent = DAY_DESCRIPTIONS[day - 1];
        this.dayContinue = onContinue;
        this.show(this.dayTransition);
        this.root.querySelector("#transition-continue").focus();
    }

    hideDayTransition() {
        this.hide(this.dayTransition);
        this.dayContinue = null;
    }

    showEnd(kind, { title, eyebrow, description, stats }, actions) {
        this.hidePause();
        this.hideClickToPlay();
        this.hideNote();
        this.hideCabinet();
        this.hideSequence();
        this.hideDeath();
        this.hideDayTransition();
        this.hide(this.hud);
        this.root.querySelector("#end-title").textContent = title;
        this.root.querySelector("#end-eyebrow").textContent = eyebrow;
        this.root.querySelector("#end-description").textContent = description;
        const statsContainer = this.root.querySelector("#end-stats");
        statsContainer.replaceChildren();
        stats.forEach(([label, value]) => {
            const item = document.createElement("div");
            const itemLabel = document.createElement("span");
            const itemValue = document.createElement("strong");
            itemLabel.textContent = label;
            itemValue.textContent = value;
            item.append(itemLabel, itemValue);
            statsContainer.appendChild(item);
        });
        const actionsContainer = this.root.querySelector("#end-actions");
        actionsContainer.replaceChildren();
        actions.forEach(({ label, primary = false, onClick }) => {
            const button = document.createElement("button");
            button.textContent = label;
            if (primary) button.className = "primary-button";
            button.addEventListener("click", onClick);
            actionsContainer.appendChild(button);
        });
        this.endScreen.dataset.kind = kind;
        this.show(this.endScreen);
    }

    showError(message, actions) {
        this.errorActions = actions;
        this.root.querySelector("#error-message").textContent = message;
        this.show(this.errorScreen);
    }

    hideError() {
        this.hide(this.errorScreen);
    }

    setPauseTime(seconds, saved = true) {
        this.pauseSummary.textContent = `${saved ? "Progress saved" : "Save failed"} · Day ${this.day} · Lives ${this.lives} / 3 · ${formatTime(seconds)} in the house`;
    }

    formatTime(seconds) {
        return formatTime(seconds);
    }

    reset() {
        clearTimeout(this.toastTimer);
        clearTimeout(this.areaTimer);
        clearTimeout(this.scareTimer);
        this.scareFlash.classList.remove("scare-active");
        this.hide(this.scareFlash);
        this.hideDeath();
        this.resolveConfirm(false);
        [
            this.loadingScreen,
            this.areaLoading,
            this.toast,
            this.hud,
            this.clickToPlay,
            this.pauseScreen,
            this.settingsScreen,
            this.confirmScreen,
            this.noteScreen,
            this.cabinetScreen,
            this.sequenceScreen,
            this.deathScreen,
            this.dayTransition,
            this.endScreen,
            this.errorScreen
        ].forEach((element) => this.hide(element));
        this.lastHint = "";
        this.lastBattery = -1;
        this.lastFlashOn = null;
        this.lastLivesRendered = null;
        this.lastKeys = -1;
        this.lastClues = -1;
        this.lastBooks = -1;
        this.lastBatteries = -1;
        this.lastStamina = -1;
        this.lastThreat = -1;
        this.lastStage = "";
        this.vitalsExhausted = false;
        this.hide(this.touchControls);
        this.setHiding(null);
        this.setDay(1);
        this.setLives(3);
        this.noteClose = null;
        this.cabinetSubmit = null;
        this.cabinetClose = null;
        this.sequenceSubmit = null;
        this.sequenceClose = null;
        this.dayContinue = null;
        this.settingsClose = null;
        this.settingsApply = null;
        this.enterCallback = null;
        this.pauseActions = null;
        this.errorActions = null;
        this.root.hidden = true;
    }

    dispose() {
        document.removeEventListener("keydown", this.keyHandler);
        this.touchAbort.abort();
        clearTimeout(this.toastTimer);
        clearTimeout(this.areaTimer);
        clearTimeout(this.scareTimer);
        this.root.remove();
    }
}

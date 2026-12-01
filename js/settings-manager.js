import { normalizeDifficulty } from "./difficulty.js";

const SETTINGS_KEY = "behindTheDark_settings_v1";

const DEFAULTS = Object.freeze({
    graphics: "medium",
    sensitivity: 1,
    flashlightBrightness: 1,
    volume: 0.55,
    difficulty: "medium"
});

function getDefaultStorage() {
    try {
        return globalThis.localStorage ?? null;
    } catch {
        return null;
    }
}

export class SettingsManager {
    constructor(storage = getDefaultStorage()) {
        this.storage = storage;
    }

    load() {
        try {
            const value = JSON.parse(this.storage?.getItem(SETTINGS_KEY) || "{}");
            return {
                graphics: ["low", "medium", "high"].includes(value.graphics) ? value.graphics : DEFAULTS.graphics,
                sensitivity: Number.isFinite(value.sensitivity)
                    ? Math.max(0.25, Math.min(2, value.sensitivity))
                    : DEFAULTS.sensitivity,
                flashlightBrightness: Number.isFinite(value.flashlightBrightness)
                    ? Math.max(0.6, Math.min(1.5, value.flashlightBrightness))
                    : DEFAULTS.flashlightBrightness,
                volume: Number.isFinite(value.volume)
                    ? Math.max(0, Math.min(1, value.volume))
                    : DEFAULTS.volume,
                difficulty: normalizeDifficulty(value.difficulty)
            };
        } catch {
            return { ...DEFAULTS };
        }
    }

    save(settings) {
        const safe = {
            graphics: ["low", "medium", "high"].includes(settings.graphics) ? settings.graphics : DEFAULTS.graphics,
            sensitivity: Math.max(0.25, Math.min(2, Number(settings.sensitivity) || DEFAULTS.sensitivity)),
            flashlightBrightness: Math.max(0.6, Math.min(1.5, Number(settings.flashlightBrightness) || DEFAULTS.flashlightBrightness)),
            volume: Math.max(0, Math.min(1, Number(settings.volume) || 0)),
            difficulty: normalizeDifficulty(settings.difficulty)
        };
        try {
            this.storage?.setItem(SETTINGS_KEY, JSON.stringify(safe));
        } catch {
            return safe;
        }
        return safe;
    }
}

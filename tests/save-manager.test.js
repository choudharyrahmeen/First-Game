import assert from "node:assert/strict";
import test from "node:test";
import { SAVE_KEY, SAVE_VERSION, SaveManager, createNewSave, normalizeSave } from "../js/save-manager.js";
import { SettingsManager } from "../js/settings-manager.js";

class MemoryStorage {
    constructor() {
        this.values = new Map();
    }

    getItem(key) {
        return this.values.get(key) ?? null;
    }

    setItem(key, value) {
        this.values.set(key, String(value));
    }

    removeItem(key) {
        this.values.delete(key);
    }
}

test("first-time players do not have an unfinished save", () => {
    const manager = new SaveManager(SAVE_KEY, new MemoryStorage());
    assert.equal(manager.hasUnfinished(), false);
    assert.equal(manager.load(), null);
});

test("new games create a valid active save and fresh progress", () => {
    const manager = new SaveManager(SAVE_KEY, new MemoryStorage());
    const saved = manager.save(createNewSave());
    assert.equal(saved.status, "active");
    assert.equal(manager.hasUnfinished(), true);
    assert.deepEqual(saved.inventory.keys, []);
    assert.equal(saved.player.room, "foyer");
});

test("position, room, inventory, objectives and doors survive a round trip", () => {
    const manager = new SaveManager(SAVE_KEY, new MemoryStorage());
    const state = createNewSave();
    state.player = { position: [-8, 1.65, -2], yaw: 1.2, pitch: -0.2, room: "study", stamina: 63 };
    state.inventory = { keys: ["brassKey"], clues: ["studyNote"], books: [], batteries: 1 };
    state.collectedPickups = ["brassKey", "studyNote", "batteryHall"];
    state.objectives = ["find-brass-key"];
    state.unlockedDoors.push("bedroomDoor");
    state.openDoors.push("bedroomDoor");
    state.elapsed = 93.5;
    manager.save(state);

    const restored = manager.load();
    assert.deepEqual(restored.player, state.player);
    assert.deepEqual(restored.inventory, state.inventory);
    assert.deepEqual(restored.objectives, state.objectives);
    assert.ok(restored.unlockedDoors.includes("bedroomDoor"));
    assert.ok(restored.openDoors.includes("bedroomDoor"));
    assert.equal(restored.elapsed, 93.5);
});

test("completed games never expose CONTINUE", () => {
    const manager = new SaveManager(SAVE_KEY, new MemoryStorage());
    manager.markCompleted(createNewSave());
    assert.equal(manager.load().status, "completed");
    assert.equal(manager.hasUnfinished(), false);
});

test("corrupted saves are ignored and removed", () => {
    const storage = new MemoryStorage();
    storage.setItem(SAVE_KEY, "{not-json");
    const manager = new SaveManager(SAVE_KEY, storage);
    assert.equal(manager.hasUnfinished(), false);
    assert.equal(storage.getItem(SAVE_KEY), null);
    assert.match(manager.lastError, /could not be read/i);
});

test("legacy marker saves are not treated as playable progress", () => {
    const storage = new MemoryStorage();
    storage.setItem("behindTheDark_save_v2", "started");
    const manager = new SaveManager(SAVE_KEY, storage);
    assert.equal(manager.hasUnfinished(), false);
});

test("invalid versions, positions and room names are rejected", () => {
    const state = createNewSave();
    assert.equal(normalizeSave({ ...state, version: SAVE_VERSION + 1 }), null);
    assert.equal(normalizeSave({ ...state, player: { ...state.player, room: "attic" } }), null);
    assert.equal(normalizeSave({ ...state, player: { ...state.player, position: [0, 900, 0] } }), null);
    assert.equal(normalizeSave({ ...state, inventory: null }), null);
});

test("locked doors cannot be restored without their required key", () => {
    const state = createNewSave();
    state.unlockedDoors = ["bedroomDoor", "cellarDoor", "exitDoor"];
    state.openDoors = ["bedroomDoor", "cellarDoor", "exitDoor"];
    const normalized = normalizeSave(state);
    assert.equal(normalized.unlockedDoors.includes("bedroomDoor"), false);
    assert.equal(normalized.unlockedDoors.includes("cellarDoor"), false);
    assert.equal(normalized.unlockedDoors.includes("exitDoor"), false);
});

test("collected batteries retain their identity regardless of collection order", () => {
    const manager = new SaveManager(SAVE_KEY, new MemoryStorage());
    const state = createNewSave();
    state.inventory.batteries = 1;
    state.collectedPickups = ["batteryLiving"];
    manager.save(state);

    const restored = manager.load();
    assert.equal(restored.inventory.batteries, 1);
    assert.deepEqual(restored.collectedPickups, ["batteryLiving"]);
});

test("older pickup state without IDs still restores the inferred battery", () => {
    const state = createNewSave();
    state.inventory.batteries = 1;
    delete state.collectedPickups;
    const restored = normalizeSave(state);
    assert.equal(restored.inventory.batteries, 1);
    assert.ok(restored.collectedPickups.includes("batteryHall"));
});

test("storage access is optional when the browser blocks localStorage", () => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    let saveManager;
    let settingsManager;
    try {
        Object.defineProperty(globalThis, "localStorage", {
            configurable: true,
            get() { throw new Error("blocked"); }
        });
        assert.doesNotThrow(() => {
            saveManager = new SaveManager(SAVE_KEY);
            settingsManager = new SettingsManager();
        });
        assert.equal(saveManager.hasUnfinished(), false);
        assert.deepEqual(settingsManager.load(), { graphics: "medium", sensitivity: 1, flashlightBrightness: 1, volume: 0.55, difficulty: "medium" });
    } finally {
        if (descriptor) Object.defineProperty(globalThis, "localStorage", descriptor);
        else delete globalThis.localStorage;
    }
});

test("storage failures do not crash the game", () => {
    const storage = {
        getItem() { throw new Error("blocked"); },
        setItem() { throw new Error("quota"); },
        removeItem() { throw new Error("blocked"); }
    };
    const manager = new SaveManager(SAVE_KEY, storage);
    assert.equal(manager.hasUnfinished(), false);
    assert.equal(manager.save(createNewSave()), null);
    assert.match(manager.lastError, /could not store/i);
});

test("version 3 saves migrate without losing unfinished progress", () => {
    const storage = new MemoryStorage();
    const legacy = createNewSave("hard");
    legacy.version = 3;
    legacy.player.position = [-8, 1.65, -2];
    legacy.player.room = "study";
    legacy.inventory.keys = ["brassKey"];
    storage.setItem("behindTheDark_save_v3", JSON.stringify(legacy));
    const manager = new SaveManager(SAVE_KEY, storage);
    const restored = manager.load();
    assert.equal(restored.version, SAVE_VERSION);
    assert.equal(restored.status, "active");
    assert.equal(restored.difficulty, "hard");
    assert.equal(restored.player.stamina, 100);
    assert.deepEqual(restored.player.position, [-8, 1.65, -2]);
    assert.deepEqual(restored.inventory.keys, ["brassKey"]);
    assert.equal(storage.getItem("behindTheDark_save_v3"), null);
    assert.notEqual(storage.getItem(SAVE_KEY), null);
});

test("difficulty, stamina and encounter state survive a round trip", () => {
    const manager = new SaveManager(SAVE_KEY, new MemoryStorage());
    const state = createNewSave("hard");
    state.player.stamina = 41;
    state.elapsed = 610;
    state.horror = { encounterAt: 600, appeared: true };
    state.enemy.awareness = 0.72;
    state.enemy.active = true;
    manager.save(state);
    const restored = manager.load();
    assert.equal(restored.difficulty, "hard");
    assert.equal(restored.player.stamina, 41);
    assert.deepEqual(restored.horror, state.horror);
    assert.equal(restored.enemy.awareness, 0.72);
    assert.equal(restored.enemy.active, true);
});

test("difficulty settings persist and invalid choices fall back to medium", () => {
    const storage = new MemoryStorage();
    const manager = new SettingsManager(storage);
    const saved = manager.save({ graphics: "high", sensitivity: 1.4, volume: 0.3, difficulty: "hard" });
    assert.equal(saved.difficulty, "hard");
    assert.equal(manager.load().difficulty, "hard");
    storage.setItem("behindTheDark_settings_v1", JSON.stringify({ difficulty: "impossible" }));
    assert.equal(manager.load().difficulty, "medium");
});

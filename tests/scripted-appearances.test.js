import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "../vendor/three.module.js";
import { APPEARANCE_IDS, SCRIPTED_APPEARANCES, ScriptedAppearanceManager } from "../js/scripted-appearances.js";
import { normalizeSave, createNewSave } from "../js/save-manager.js";

function makeManager(triggered = []) {
    const calls = [];
    const appearances = [];
    const jumpScares = {
        trigger(category, context) {
            calls.push({ category, context });
            return {
                type: "jumpscare",
                category,
                intensity: context.intensity,
                position: new THREE.Vector3(context.position.x, context.position.y, context.position.z)
            };
        }
    };
    const manager = new ScriptedAppearanceManager(jumpScares, {
        triggered,
        getPosition: () => new THREE.Vector3(1, 0, 2),
        onAppearance: (appearance, position) => appearances.push({ appearance, position })
    });
    return { manager, calls, appearances };
}

test("four authored appearances exactly fill the twenty-minute schedule", () => {
    assert.equal(SCRIPTED_APPEARANCES.length, 4);
    assert.deepEqual(SCRIPTED_APPEARANCES.map((entry) => entry.at), [600, 300, 180, 120]);
    assert.equal(SCRIPTED_APPEARANCES.reduce((total, entry) => total + entry.at, 0), 1200);
    assert.equal(new Set(SCRIPTED_APPEARANCES.map((entry) => entry.entrance)).size, 4);
    assert.equal(new Set(SCRIPTED_APPEARANCES.map((entry) => entry.motion)).size, 4);
    assert.equal(new Set(SCRIPTED_APPEARANCES.map((entry) => entry.sound)).size, 4);
});

test("appearances trigger once, use major entrances, and persist", () => {
    const { manager, calls, appearances } = makeManager();
    SCRIPTED_APPEARANCES.forEach((appearance) => {
        const result = manager.update(0.05, { day: appearance.day, elapsed: appearance.at });
        assert.equal(result.id, appearance.id);
        assert.equal(calls.at(-1).context.force, true);
        assert.equal(calls.at(-1).context.entrance, appearance.entrance);
        assert.equal(calls.at(-1).context.motion, appearance.motion);
        assert.equal(calls.at(-1).context.duration, appearance.duration);
        manager.tickDuration(appearance.duration + 0.1);
        assert.equal(manager.update(0.05, { day: appearance.day, elapsed: appearance.at + 1 }), null);
    });
    assert.equal(appearances.length, 4);
    assert.deepEqual(manager.serialize(), APPEARANCE_IDS);
    const restored = makeManager(manager.serialize()).manager;
    assert.equal(restored.update(0.05, { day: 4, elapsed: 500 }), null);
});

test("appearance identifiers survive save normalization", () => {
    const save = normalizeSave({
        ...createNewSave(),
        scriptedAppearances: ["day1-window", "day1-window", "not-real"]
    });
    assert.deepEqual(save.scriptedAppearances, ["day1-window"]);
});

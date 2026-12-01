import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "../vendor/three.module.js";
import { JUMPSCARE_CATEGORIES, JumpScareManager } from "../js/jumpscare-manager.js";

function makeManager() {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera();
    camera.position.set(0, 1.65, 5);
    camera.lookAt(0, 1.65, 0);
    camera.updateMatrixWorld(true);
    const scares = [];
    const manager = new JumpScareManager(scene, camera, {
        random: () => 0,
        onScare: (event) => scares.push(event)
    });
    return { scene, camera, manager, scares };
}

test("all ten jumpscare categories create real short-lived apparitions", () => {
    const { scene, manager, scares } = makeManager();
    assert.equal(JUMPSCARE_CATEGORIES.length, 10);
    JUMPSCARE_CATEGORIES.forEach((category) => {
        manager.clear();
        const event = manager.trigger(category);
        assert.equal(event.category, category);
        assert.equal(manager.active.length, 1);
        assert.equal(scares.at(-1).category, category);
        assert.ok(manager.active[0].group.children.length >= 8);
        manager.update(1);
        assert.equal(manager.active.length, 0);
        assert.equal(scene.children.length, 0);
    });
    manager.dispose();
});

test("global and per-category cooldowns prevent jumpscare spam", () => {
    const { manager } = makeManager();
    assert.equal(manager.trigger("door").category, "door");
    assert.equal(manager.trigger("door"), null);
    assert.equal(manager.trigger("corridor"), null);
    manager.update(16.1);
    assert.equal(manager.trigger("door"), null);
    assert.equal(manager.trigger("corridor").category, "corridor");
    manager.update(56);
    assert.equal(manager.trigger("door").category, "door");
    manager.dispose();
});

test("chance-based triggers do not fire when the roll is too high", () => {
    const { manager } = makeManager();
    const originalRandom = manager.random;
    manager.random = () => 0.9;
    assert.equal(manager.maybeTrigger("sound", {}, 0.2), null);
    manager.random = originalRandom;
    assert.equal(manager.maybeTrigger("sound", {}, 0.2).category, "sound");
    manager.dispose();
});

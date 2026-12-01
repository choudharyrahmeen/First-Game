import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "../vendor/three.module.js";
import { AudioManager } from "../js/audio-manager.js";
import { GameEngine } from "../js/game-engine.js";
import { World } from "../js/world.js";

function materials() {
    return {
        floor: new THREE.MeshStandardMaterial(),
        marble: new THREE.MeshStandardMaterial(),
        ceiling: new THREE.MeshStandardMaterial(),
        wood: new THREE.MeshStandardMaterial(),
        darkWood: new THREE.MeshStandardMaterial(),
        metal: new THREE.MeshStandardMaterial(),
        black: new THREE.MeshStandardMaterial(),
        bone: new THREE.MeshStandardMaterial(),
        red: new THREE.MeshStandardMaterial(),
        glass: new THREE.MeshStandardMaterial(),
        wall: new THREE.MeshStandardMaterial(),
        ground: new THREE.MeshStandardMaterial(),
        leaf: new THREE.MeshStandardMaterial()
    };
}

function makeWorld() {
    const shared = materials();
    const world = new World(new THREE.Scene(), {
        getMaterial: async (key) => shared[key]
    }, { onError() {} });
    return { world, scene: world.scene };
}

test("light budget keeps only nearby room lights active", async () => {
    const { world, scene } = makeWorld();
    try {
        for (const roomId of ["foyer", "hall", "study", "living", "bedroom"]) {
            await world.ensureRoom(roomId);
        }
        world.currentRoom = "foyer";
        world.updateLightBudget(new THREE.Vector3(0, 1.65, 7));
        assert.equal(world.roomLights.get("foyer").visible, true);
        assert.equal(world.nearRooms.size <= world.lightBudgetSize + 1, true);
        let activeLights = 0;
        scene.traverse((object) => {
            if (object.isPointLight && object.visible) activeLights += 1;
        });
        assert.equal(activeLights <= world.lightBudgetSize + 1, true);
        assert.equal(activeLights > 0, true);
    } finally {
        world.dispose();
    }
});

test("window rain updates are throttled and bounded to nearby rooms", async () => {
    const { world } = makeWorld();
    try {
        await world.ensureRoom("foyer");
        await world.ensureRoom("hall");
        world.updateLightBudget(new THREE.Vector3(0, 1.65, 7));
        const effects = world.groups.get("foyer").userData.windowEffects;
        assert.ok(effects.length > 0);
        const attribute = effects[0].rain.geometry.attributes.position;
        const beforeVersion = attribute.version;
        const before = attribute.array[1];
        world.windowWeatherTimer = 0;
        world.updateWindowWeather(0.016, { wind: 0.5, rain: 1, lightning: 0 });
        assert.equal(attribute.version, beforeVersion);
        assert.equal(attribute.array[1], before);
        world.updateWindowWeather(0.05, { wind: 0.5, rain: 1, lightning: 0 });
        assert.equal(attribute.version > beforeVersion, true);
        assert.notEqual(attribute.array[1], before);
    } finally {
        world.dispose();
    }
});

test("collision buckets cover every collider and include outdoor colliders", async () => {
    const { world } = makeWorld();
    try {
        const bucketed = [...world.collidersByFloor.values()].reduce((total, bucket) => total + bucket.length, 0);
        assert.equal(bucketed, world.colliders.length);
        await world.ensureRoom("frontYard");
        const ground = world.collidersByFloor.get(0) || [];
        assert.equal(ground.some((collider) => collider.id.startsWith("garden-lamp")), true);
        assert.equal(world.collides(8.5, 20, 0.32, 1.65), true);
    } finally {
        world.dispose();
    }
});

test("room acoustics switch between cellar, observatory and outdoor presets", () => {
    const audio = Object.create(AudioManager.prototype);
    Object.assign(audio, {
        context: null,
        roomId: null,
        outdoor: false,
        threat: 0,
        settings: { difficulty: "medium" },
        acoustics: { reverb: 0.18, muffle: 5200, drone: 1, wind: 1, rain: 0.022 }
    });
    audio.setRoom("cellar");
    assert.equal(audio.roomId, "cellar");
    assert.equal(audio.acoustics.reverb, 0.4);
    audio.roomId = "observatory";
    assert.equal(audio.resolveAcoustics().muffle, 6200);
    audio.outdoor = true;
    assert.equal(audio.resolveAcoustics().muffle, 9000);
    assert.equal(audio.resolveAcoustics().rain, 0.115);
});

test("spatial audio drops inaudible sounds and respects per-group voice limits", () => {
    const audio = Object.create(AudioManager.prototype);
    Object.assign(audio, {
        context: { state: "running" },
        master: true,
        effects: { connect() {} },
        reverbSend: { connect() {} },
        activeVoices: new Set(),
        voiceCounts: new Map(),
        hrtfVoices: 0,
        listenerReady: true,
        listenerPosition: new THREE.Vector3()
    });
    const source = { disconnect() {} };
    const gain = { connect() {}, disconnect() {} };
    assert.equal(audio.route(source, gain, { position: { x: 100, y: 0, z: 0 }, maxDistance: 12 }), false);
    const sourceA = { disconnect() {} };
    assert.equal(audio.route(sourceA, { connect() {}, disconnect() {} }, { group: "audit", groupLimit: 1 }), true);
    assert.equal(audio.route({ disconnect() {} }, { connect() {}, disconnect() {} }, { group: "audit", groupLimit: 1 }), false);
    assert.equal(audio.voiceCounts.get("audit"), 1);
    sourceA.onended();
    assert.equal(audio.voiceCounts.has("audit"), false);
});

test("adaptive quality lowers render resolution only after sustained slow frames", () => {
    const engine = Object.create(GameEngine.prototype);
    const calls = [];
    Object.assign(engine, {
        renderer: { setPixelRatio(value) { calls.push(value); } },
        settings: { graphics: "medium" },
        elapsed: 10,
        frameTimeAvg: 1 / 60,
        qualityTimer: 0,
        qualityScale: 1,
        basePixelRatio: 1,
        perfStats: { fps: 60, scale: 1 }
    });
    for (let index = 0; index < 20; index += 1) engine.updateAdaptiveQuality(1 / 60);
    assert.equal(calls.length, 0);
    for (let index = 0; index < 140; index += 1) engine.updateAdaptiveQuality(1 / 30);
    assert.equal(engine.qualityScale < 1, true);
    assert.equal(calls.length > 0, true);
    assert.equal(calls.at(-1), engine.basePixelRatio * engine.qualityScale);
});

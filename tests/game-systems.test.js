import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "../vendor/three.module.js";
import { Enemy } from "../js/enemy.js";
import { Flashlight } from "../js/flashlight.js";
import { GameEngine } from "../js/game-engine.js";
import { PlayerController } from "../js/player.js";
import { NAV_NODES, PICKUPS, ROOMS, getRoomAt } from "../js/room-data.js";
import { createNewSave, normalizeSave, SaveManager } from "../js/save-manager.js";
import { World } from "../js/world.js";

class MemoryStorage {
    constructor() {
        this.values = new Map();
    }
    getItem(key) { return this.values.get(key) ?? null; }
    setItem(key, value) { this.values.set(key, String(value)); }
    removeItem(key) { this.values.delete(key); }
}

globalThis.document = { addEventListener() {} };
globalThis.window = { addEventListener() {}, innerWidth: 1280, innerHeight: 720 };

function makeWorld() {
    const world = new World(new THREE.Scene(), {}, { onError() {} });
    world.restore(createNewSave());
    return world;
}

test("room lookup identifies every connected area", () => {
    assert.equal(getRoomAt(0, 7), "foyer");
    assert.equal(getRoomAt(0, -2), "hall");
    assert.equal(getRoomAt(-9, -2), "study");
    assert.equal(getRoomAt(9, 2), "living");
    assert.equal(getRoomAt(9, -8), "bedroom");
    assert.equal(getRoomAt(-9, -9, -2.55), "cellar");
});

test("walls and furniture block first-person movement", () => {
    const world = makeWorld();
    assert.equal(world.collides(0, 7, 0.28), false);
    assert.equal(world.collides(-3.6, 7, 0.28), true);
    assert.equal(world.collides(2.8, 8.7, 0.28), true);
    assert.equal(world.collides(NAV_NODES.livingCenter[0], NAV_NODES.livingCenter[1], 0.32), false);

    const position = new THREE.Vector3(0, 1.65, 9.5);
    world.resolveMovement(position, 0, 3, 0.28);
    assert.ok(position.z < 9.7, `closed front door was crossed at z=${position.z}`);
});

test("the open hall door allows passage into the main hall", () => {
    const world = makeWorld();
    const position = new THREE.Vector3(0, 1.65, 2.6);
    world.resolveMovement(position, 0, -2, 0.28);
    assert.ok(position.z < 1.5);
});

test("locked bedroom door requires and consumes no brass key", () => {
    const world = makeWorld();
    const position = new THREE.Vector3(3.5, 1.65, -8);
    world.resolveMovement(position, 2, 0, 0.28);
    assert.ok(position.x < 3.7);

    const locked = world.interactDoor("bedroomDoor");
    assert.equal(locked.type, "locked");
    world.inventory.keys.push("brassKey");
    const unlocked = world.interactDoor("bedroomDoor");
    assert.equal(unlocked.type, "unlocked");
    assert.ok(world.inventory.keys.includes("brassKey"));
    world.doorAngles.bedroomDoor = -Math.PI / 2;
    position.x = 3.5;
    world.resolveMovement(position, 2, 0, 0.28);
    assert.ok(position.x > 5);
});

test("keys, notes and batteries update persistent inventory state", () => {
    const world = makeWorld();
    ["brassKey", "studyNote", "batteryHall"].forEach((id) => {
        const pickup = PICKUPS.find((entry) => entry.id === id);
        const result = world.interact({ type: "pickup", id, pickup });
        assert.equal(result.type, "pickup");
    });
    assert.deepEqual(world.inventory.keys, ["brassKey"]);
    assert.deepEqual(world.inventory.clues, ["studyNote"]);
    assert.equal(world.inventory.batteries, 1);
    assert.equal(world.serialize().collectedPickups.length, 3);
});

test("enemy navigation reaches the foyer through unlocked doors", () => {
    const world = makeWorld();
    const enemy = new Enemy(new THREE.Scene(), world, {});
    const path = enemy.findPath("studyCenter", "foyer");
    assert.ok(path.includes("studyDoor"));
    assert.ok(path.includes("foyerDoor"));
    assert.equal(enemy.isNodeAccessible("bedroomCenter"), false);
    world.inventory.keys.push("brassKey");
    world.unlockDoor("bedroomDoor");
    assert.equal(enemy.isNodeAccessible("bedroomCenter"), true);
    enemy.dispose();
});

test("the flashlight increases creature detection range", () => {
    const world = makeWorld();
    const camera = new THREE.PerspectiveCamera(74, 16 / 9, 0.1, 80);
    const player = new PlayerController(camera, world, { sensitivity: 1 });
    player.restore(createNewSave());
    player.setEnabled(true);
    const enemy = new Enemy(new THREE.Scene(), world, {});
    enemy.position.set(0, 0, 0);
    enemy.yaw = Math.PI;
    enemy.group.rotation.y = Math.PI;
    enemy.state = "idle";
    enemy.decisionTimer = 999;
    enemy.activate();
    enemy.setEnabled(true);

    assert.equal(enemy.canSeePlayer(player, false), false);
    assert.equal(enemy.canSeePlayer(player, true), true);
    enemy.update(0.016, player, false);
    assert.equal(enemy.state, "idle");
    for (let frame = 0; frame < 45; frame += 1) enemy.update(0.016, player, true);
    assert.equal(enemy.state, "chase");
    enemy.dispose();
    player.dispose();
});

test("the creature catches the player using horizontal distance", () => {
    const world = makeWorld();
    const camera = new THREE.PerspectiveCamera(74, 16 / 9, 0.1, 80);
    const player = new PlayerController(camera, world, { sensitivity: 1 });
    player.restore(createNewSave());
    player.setEnabled(true);
    let caught = false;
    const enemy = new Enemy(new THREE.Scene(), world, {}, { onCatch: () => { caught = true; } });
    enemy.position.set(0, 0, 7);
    camera.position.set(0, 1.65, 7);
    enemy.activate();
    enemy.setEnabled(true);
    enemy.update(0.016, player, false);
    assert.equal(caught, true);
    enemy.dispose();
    player.dispose();
});

test("repeated pause attempts still suspend game audio", () => {
    const calls = [];
    const engine = Object.create(GameEngine.prototype);
    Object.assign(engine, {
        disposed: false,
        paused: true,
        audio: { setPaused(value) { calls.push(value); } }
    });
    engine.pause(false);
    assert.deepEqual(calls, [true]);
});

test("game-over saves keep checkpoints and victory saves stay completed", () => {
    const state = createNewSave();
    let activeWrites = 0;
    let completionWrites = 0;
    const engine = Object.create(GameEngine.prototype);
    Object.assign(engine, {
        disposed: false,
        initialized: true,
        ended: true,
        scene: { userData: { victory: false } },
        snapshot: () => state,
        saveManager: {
            load: () => state,
            save: () => { activeWrites += 1; return state; },
            markCompleted: (snapshot) => {
                completionWrites += 1;
                return { ...snapshot, status: "completed" };
            }
        }
    });

    assert.equal(engine.saveNow(), state);
    assert.equal(activeWrites, 0);
    engine.scene.userData.victory = true;
    assert.equal(engine.saveNow().status, "completed");
    assert.equal(completionWrites, 1);
    assert.equal(activeWrites, 0);
});

test("the final life is persisted as zero when the run is completed", () => {
    const state = { ...createNewSave(), lives: 1 };
    let completed = null;
    let hudLives = null;
    const engine = Object.create(GameEngine.prototype);
    Object.assign(engine, {
        disposed: false,
        ended: false,
        deathPending: false,
        day: 1,
        elapsed: 0,
        snapshot: () => state,
        saveManager: {
            markCompleted: (snapshot) => {
                completed = { ...snapshot, status: "completed" };
                return completed;
            }
        },
        ui: {
            setLives: (lives) => { hudLives = lives; },
            showDeath: () => {}
        },
        audio: {
            playAttack: () => {},
            setPaused: () => {}
        },
        enemy: { position: { x: 0, y: 0, z: 0 } },
        pause: () => {}
    });

    engine.gameOver();

    assert.equal(completed.status, "completed");
    assert.equal(completed.lives, 0);
    assert.equal(hudLives, 0);
});

test("scripted appearances leave normal AI running and victory requires all five books", () => {
    const makeTickEngine = (day, bookCount) => {
        const calls = { appearances: 0, enemy: 0, victories: 0 };
        const engine = Object.create(GameEngine.prototype);
        Object.assign(engine, {
            paused: false,
            ended: false,
            disposed: false,
            animationFrame: 0,
            lastFrameTime: 0,
            elapsed: 0,
            dayElapsed: 0,
            autosaveTimer: 0,
            hudTimer: 0,
            day,
            currentRoom: "foyer",
            storm: { state: { rain: 1, wind: 0.5, lightning: 0 }, update: () => [] },
            audio: { updateListener() {}, update() {} },
            player: {
                moving: false,
                sprinting: false,
                camera: { position: new THREE.Vector3(0, 1.65, day === 4 ? 11 : 7) },
                update() {}
            },
            flashlight: { on: false, update() {} },
            world: {
                inventory: {
                    keys: ["brassKey", "ironKey", "copperKey", "silverKey", "rustedKey"],
                    books: Array.from({ length: bookCount }, (_, index) => `book-${index}`)
                },
                puzzles: { archiveCabinet: true, libraryOrder: true, observatorySymbols: true },
                doorStates: { exitDoor: { unlocked: true, open: true } },
                update() {}
            },
            jumpScares: { update() {} },
            scareDirector: { update() {} },
            appearances: {
                update() { calls.appearances += 1; },
                tickDuration() {}
            },
            enemy: {
                active: false,
                group: { visible: false },
                position: new THREE.Vector3(),
                update() {
                    calls.enemy += 1;
                    if (day === 1) engine.ended = true;
                }
            },
            updateStormLighting() {},
            updateHorrorDirector() {},
            updateInteractionHint() {},
            updateHUD() {},
            saveNow() {},
            victory() {
                calls.victories += 1;
                engine.ended = true;
            },
            renderer: { render() { engine.paused = true; } }
        });
        return { engine, calls };
    };

    const day1 = makeTickEngine(1, 0);
    day1.engine.tick(16);
    assert.equal(day1.calls.appearances, 1);
    assert.equal(day1.calls.enemy, 1);

    const complete = makeTickEngine(4, 5);
    complete.engine.tick(16);
    assert.equal(complete.calls.enemy, 1);
    assert.equal(complete.calls.victories, 1);

    const incomplete = makeTickEngine(4, 4);
    incomplete.engine.tick(16);
    assert.equal(incomplete.calls.enemy, 1);
    assert.equal(incomplete.calls.victories, 0);
});

test("WASD movement is smooth and crouch lowers the camera", () => {
    const world = makeWorld();
    const camera = new THREE.PerspectiveCamera(74, 16 / 9, 0.1, 80);
    const player = new PlayerController(camera, world, { sensitivity: 1 });
    player.restore(createNewSave());
    player.setEnabled(true);
    player.keys.add("KeyW");
    for (let frame = 0; frame < 60; frame += 1) player.update(1 / 60);
    assert.ok(camera.position.z < 5, `player only moved to z=${camera.position.z}`);
    player.keys.clear();
    player.keys.add("ControlLeft");
    for (let frame = 0; frame < 60; frame += 1) player.update(1 / 60);
    assert.ok(camera.position.y < 1.1);
    player.dispose();
});

test("flashlight toggles, fades and restores battery", () => {
    const camera = new THREE.PerspectiveCamera();
    const flashlight = new Flashlight(camera, { graphics: "medium" });
    assert.equal(flashlight.toggle(), true);
    flashlight.update(0.2);
    assert.ok(flashlight.light.intensity > 0);
    assert.ok(flashlight.battery < 100);
    flashlight.toggle();
    flashlight.update(1);
    assert.ok(flashlight.light.intensity < 0.01);
    flashlight.battery = 10;
    flashlight.addBattery();
    assert.equal(flashlight.battery, 48);
    flashlight.dispose();
});

test("enemy ground positions and collected pickup IDs survive saves", () => {
    const storage = new MemoryStorage();
    const manager = new SaveManager("test-save", storage);
    const state = createNewSave();
    state.enemy = { position: [-8, 0, -8], yaw: 1, state: "search", lastKnown: [0, 0, -2], patrolIndex: 3, awareness: 0.65, active: true };
    state.inventory.keys = ["brassKey"];
    state.collectedPickups = ["brassKey"];
    manager.save(state);
    const restored = manager.load();
    assert.deepEqual(restored.enemy, state.enemy);
    assert.deepEqual(restored.collectedPickups, ["brassKey"]);
});

test("safe room checkpoints remain inside their rooms", () => {
    Object.values(ROOMS).forEach((room) => {
        assert.equal(getRoomAt(room.checkpoint[0], room.checkpoint[2], room.checkpoint[1]), room.id);
        assert.equal(normalizeSave({ ...createNewSave(), checkpoint: { ...createNewSave().checkpoint, position: room.checkpoint, room: room.id } }).checkpoint.room, room.id);
    });
});

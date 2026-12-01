import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "../vendor/three.module.js";
import { CreatureModel } from "../js/creature-model.js";
import { getDifficulty } from "../js/difficulty.js";
import { Enemy } from "../js/enemy.js";
import { Flashlight } from "../js/flashlight.js";
import { GameEngine } from "../js/game-engine.js";
import { HorrorDirector } from "../js/horror-director.js";
import { PlayerController } from "../js/player.js";
import { NAV_NODES } from "../js/room-data.js";
import { createNewSave } from "../js/save-manager.js";
import { World } from "../js/world.js";

globalThis.document = { addEventListener() {} };
globalThis.window = { addEventListener() {}, innerWidth: 1280, innerHeight: 720 };

function makeWorld() {
    const world = new World(new THREE.Scene(), {}, { onError() {} });
    world.restore(createNewSave());
    return world;
}

function makePlayer(difficulty = "medium", touch = false) {
    const world = makeWorld();
    const camera = new THREE.PerspectiveCamera(74, 16 / 9, 0.1, 80);
    const player = new PlayerController(camera, world, { sensitivity: 1, difficulty, touch });
    player.restore(createNewSave(difficulty));
    player.setEnabled(true);
    return { world, camera, player };
}

test("difficulty profiles change real survival and creature values", () => {
    const easy = getDifficulty("easy");
    const medium = getDifficulty("medium");
    const hard = getDifficulty("hard");
    assert.ok(easy.reactionTime > medium.reactionTime && medium.reactionTime > hard.reactionTime);
    assert.ok(easy.enemySpeed < medium.enemySpeed && medium.enemySpeed < hard.enemySpeed);
    assert.ok(easy.staminaDrain < medium.staminaDrain && medium.staminaDrain < hard.staminaDrain);
    assert.ok(easy.batteryDrain < medium.batteryDrain && medium.batteryDrain < hard.batteryDrain);
    assert.ok(easy.directorIntensity < medium.directorIntensity && medium.directorIntensity < hard.directorIntensity);
    assert.equal(getDifficulty("invalid"), medium);
});

test("the horror director escalates through every stage and emits a timed encounter", () => {
    const director = new HorrorDirector({ random: () => 0.5 });
    assert.equal(director.stage.id, "calm");
    director.setElapsed(100);
    assert.equal(director.stage.id, "distant");
    director.setElapsed(190);
    assert.equal(director.stage.id, "unease");
    director.setElapsed(370);
    assert.equal(director.stage.id, "presence");
    director.setElapsed(520);
    assert.equal(director.stage.id, "imminent");
    director.setElapsed(600);
    assert.equal(director.stage.id, "encounter");
    assert.equal(director.appeared, true);

    const timed = new HorrorDirector({ encounterAt: 1, random: () => 0.5 });
    timed.setElapsed(0.9);
    const result = timed.update(0.2);
    assert.equal(result.encounterDue, true);
    assert.ok(result.events.some((event) => event.type === "encounter"));
    assert.equal(timed.remaining, 0);
});

test("hard difficulty creates stronger and more frequent suspense", () => {
    const easy = new HorrorDirector({ difficulty: "easy", random: () => 0.5 });
    const hard = new HorrorDirector({ difficulty: "hard", random: () => 0.5 });
    easy.setElapsed(360);
    hard.setElapsed(360);
    easy.update(1);
    hard.update(1);
    assert.ok(hard.threat > easy.threat);
    assert.ok(hard.nextEventAt - 360 < easy.nextEventAt - 360);
});

test("sprinting drains stamina and exhaustion recovers after release", () => {
    const { player } = makePlayer("medium");
    player.keys.add("KeyW");
    player.keys.add("ShiftLeft");
    for (let frame = 0; frame < 540; frame += 1) player.update(1 / 60);
    assert.equal(player.sprinting, false);
    assert.equal(player.exhausted, true);
    assert.ok(player.stamina < 24);
    player.keys.clear();
    for (let frame = 0; frame < 900; frame += 1) player.update(1 / 60);
    assert.equal(player.exhausted, false);
    assert.ok(player.stamina > 95, `stamina only recovered to ${player.stamina}`);
    player.dispose();
});

test("difficulty changes stamina drain during identical sprint input", () => {
    const easy = makePlayer("easy").player;
    const hard = makePlayer("hard").player;
    [easy, hard].forEach((player) => {
        player.keys.add("KeyW");
        player.keys.add("ShiftLeft");
        for (let frame = 0; frame < 180; frame += 1) player.update(1 / 60);
    });
    assert.ok(easy.stamina > hard.stamina);
    easy.dispose();
    hard.dispose();
});

test("touch movement, sprint and look controls drive the player directly", () => {
    const { camera, player } = makePlayer("medium", true);
    player.setTouchMove(0, 1);
    player.setTouchSprint(true);
    player.addLook(120, -40);
    assert.ok(player.yaw < 0);
    assert.ok(player.pitch > 0);
    for (let frame = 0; frame < 30; frame += 1) player.update(1 / 60);
    assert.equal(player.sprinting, true);
    assert.ok(camera.position.z < 7);
    assert.ok(player.stamina < 100);
    player.clearTouchInput();
    player.update(1 / 60);
    assert.equal(player.touchSprint, false);
    player.dispose();
});

test("the upgraded flashlight has longer range, stronger output and quality-aware shadows", () => {
    const camera = new THREE.PerspectiveCamera();
    const flashlight = new Flashlight(camera, { graphics: "low", difficulty: "hard" });
    assert.ok(flashlight.range >= 30);
    assert.ok(flashlight.maxIntensity >= 78);
    assert.equal(flashlight.light.castShadow, false);
    assert.equal(flashlight.toggle(), true);
    flashlight.update(1, { moving: true, sprinting: true });
    assert.ok(flashlight.light.intensity > 0);
    assert.ok(flashlight.battery < 100);
    assert.equal(flashlight.beam.visible, true);
    flashlight.dispose();
});

test("hard creatures react faster than easy creatures under the same visibility", () => {
    const easy = makePlayer("easy");
    const hard = makePlayer("hard");
    const easyEnemy = new Enemy(new THREE.Scene(), easy.world, {}, {}, { difficulty: "easy", graphics: "low" });
    const hardEnemy = new Enemy(new THREE.Scene(), hard.world, {}, {}, { difficulty: "hard", graphics: "low" });
    [easyEnemy, hardEnemy].forEach((enemy) => {
        enemy.position.set(0, 0, 2);
        enemy.yaw = Math.PI;
        enemy.group.rotation.y = Math.PI;
        enemy.state = "idle";
        enemy.decisionTimer = 999;
        enemy.activate();
        enemy.setEnabled(true);
    });
    easyEnemy.update(0.5, easy.player, true);
    hardEnemy.update(0.5, hard.player, true);
    assert.notEqual(easyEnemy.state, "chase");
    assert.equal(hardEnemy.state, "chase");
    easyEnemy.dispose();
    hardEnemy.dispose();
    easy.player.dispose();
    hard.player.dispose();
});

test("inactive creatures cannot catch the player and sprint noise triggers investigation", () => {
    const { world, camera, player } = makePlayer("medium");
    let caught = false;
    const enemy = new Enemy(new THREE.Scene(), world, {}, { onCatch: () => { caught = true; } }, { graphics: "low" });
    enemy.position.copy(camera.position);
    enemy.position.y = 0;
    enemy.setEnabled(true);
    enemy.update(0.016, player, false);
    assert.equal(caught, false);

    enemy.position.set(0, 0, 2);
    enemy.yaw = 0;
    enemy.group.rotation.y = 0;
    enemy.state = "patrol";
    enemy.decisionTimer = 0;
    enemy.activate();
    player.sprinting = true;
    enemy.update(0.016, player, false);
    assert.equal(enemy.state, "investigate");
    enemy.dispose();
    player.dispose();
});

test("encounter placement stays clear of walls at a fair distance", () => {
    const world = makeWorld();
    const enemy = new Enemy(new THREE.Scene(), world, {}, {}, { graphics: "low" });
    const playerPosition = new THREE.Vector3(0, 1.65, 7);
    assert.equal(enemy.placeForEncounter(playerPosition), true);
    const distance = Math.hypot(enemy.position.x - playerPosition.x, enemy.position.z - playerPosition.z);
    assert.ok(distance >= 8.5 && distance <= 18);
    assert.equal(world.collides(enemy.position.x, enemy.position.z, 0.32), false);
    enemy.dispose();
    world.dispose();
});

test("the procedural creature rig contains detailed geometry and animates without errors", () => {
    const root = new THREE.Group();
    const model = new CreatureModel(root, { graphics: "low", seed: 42 });
    let meshes = 0;
    root.traverse((object) => { if (object.isMesh) meshes += 1; });
    assert.ok(meshes >= 80);
    model.update(1 / 60, {
        enemyState: "chase",
        moving: true,
        speed: 3,
        awareness: 1,
        playerPosition: new THREE.Vector3(0, 0, 5),
        yaw: 0,
        time: 1
    });
    model.triggerGesture("growl");
    model.update(1 / 60, { enemyState: "chase", moving: true, speed: 3, awareness: 1, yaw: 0, time: 1.02 });
    model.dispose();
});

test("the engine applies director threat and dispatches its encounter event", () => {
    const threats = [];
    const events = [];
    const director = new HorrorDirector({ encounterAt: 1, random: () => 0.5 });
    director.setElapsed(0.9);
    const engine = Object.create(GameEngine.prototype);
    Object.assign(engine, {
        horrorDirector: director,
        player: { moving: false, sprinting: false },
        audio: { setThreat: (value) => threats.push(value) },
        flashlight: { setThreat: (value) => threats.push(value) },
        world: { setThreat: (value) => threats.push(value) },
        handleHorrorEvent: (event) => events.push(event)
    });
    engine.updateHorrorDirector(0.2);
    assert.ok(events.some((event) => event.type === "encounter"));
    assert.deepEqual(threats, [1, 1, 1]);
});

test("the creature progresses through suspicion, detection, chase, loss, search and return", () => {
    const { camera, player } = makePlayer("easy");
    let caught = false;
    const enemy = new Enemy(new THREE.Scene(), player.world, {}, { onCatch: () => { caught = true; } }, { difficulty: "easy", graphics: "low" });
    enemy.position.set(0, 0, 3.5);
    enemy.yaw = Math.PI;
    enemy.group.rotation.y = Math.PI;
    enemy.setState("idle");
    enemy.decisionTimer = 999;
    enemy.activate();
    enemy.setEnabled(true);

    enemy.update(0.2, player, false);
    assert.equal(enemy.state, "suspicious");
    enemy.update(0.6, player, false);
    assert.equal(enemy.state, "detect");
    enemy.update(0.7, player, false);
    assert.equal(enemy.state, "chase");

    player.setEnabled(false);
    enemy.update(enemy.profile.loseSightTime + 0.05, player, false);
    assert.equal(enemy.state, "search");
    enemy.searchTimer = 0.01;
    enemy.update(0.02, player, false);
    assert.equal(enemy.state, "return");
    enemy.path = [];
    enemy.pathIndex = 0;
    enemy.update(0.02, player, false);
    assert.equal(enemy.state, "patrol");

    player.setEnabled(true);
    enemy.position.set(camera.position.x, 0, camera.position.z);
    enemy.update(0.016, player, false);
    assert.equal(enemy.state, "attack");
    assert.equal(caught, true);
    enemy.dispose();
    player.dispose();
});

test("creature navigation and encounters respect floor elevation", () => {
    const { world, player } = makePlayer("medium");
    const enemy = new Enemy(new THREE.Scene(), world, {}, {}, { graphics: "low" });
    const path = enemy.findPath("upperHallCenter", "atticHallCenter");
    assert.equal(path[0], "upperHallCenter");
    assert.equal(path.at(-1), "atticHallCenter");
    assert.ok(path.includes("atticStair"));
    assert.ok(path.includes("atticLanding"));
    assert.equal(NAV_NODES.atticStair[2], 5.85);
    assert.equal(NAV_NODES.atticLanding[2], 10.05);

    const upperPosition = new THREE.Vector3(0, 5.85, 0);
    assert.equal(enemy.placeForEncounter(upperPosition), true);
    assert.ok(Math.abs(enemy.position.y - 4.2) < 0.001);
    assert.equal(world.collides(enemy.position.x, enemy.position.z, 0.32, enemy.position.y), false);
    enemy.dispose();
    player.dispose();
});

test("sprint noise and directed sounds cannot alert a creature through a floor", () => {
    const { world, camera, player } = makePlayer("medium");
    const enemy = new Enemy(new THREE.Scene(), world, {}, {}, { graphics: "low" });
    enemy.position.set(-8, -4.2, -8);
    enemy.activate();
    enemy.setEnabled(true);

    assert.equal(enemy.reactToSound(new THREE.Vector3(-8, 0.9, -8), 1, "drop"), false);
    assert.equal(enemy.reactToSound(new THREE.Vector3(-8, -3.3, -11), 1, "drop"), true);
    assert.equal(enemy.lastKnown.y, -4.2);

    enemy.setState("patrol");
    enemy.awareness = 0;
    player.sprinting = true;
    player.moving = true;
    camera.position.set(-8, 1.65, -8);
    enemy.hearMovement(0.016, player, Math.hypot(0, 5.85, 0));
    assert.equal(enemy.state, "patrol");
    enemy.dispose();
    player.dispose();
});

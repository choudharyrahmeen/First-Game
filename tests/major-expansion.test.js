import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "../vendor/three.module.js";
import { Enemy } from "../js/enemy.js";
import { PlayerController } from "../js/player.js";
import {
    BOOK_IDS,
    CABINETS,
    CLUE_IDS,
    DOORS,
    FURNITURE,
    HIDING_SPOTS,
    KEY_IDS,
    NAV_EDGES,
    NAV_NODES,
    PICKUPS,
    PUZZLES,
    ROOM_IDS,
    ROOMS,
    STAIRS,
    getFloorForY,
    getRoomAt
} from "../js/room-data.js";
import {
    DAY_ENCOUNTER_TIMES,
    getCatchRestartDay,
    getDayCheckpoint,
    getDayEncounterTime,
    getObjective
} from "../js/progression.js";
import { createCatchRestart, createNewSave, normalizeSave } from "../js/save-manager.js";
import { createLegacyPickupLayout, createPickupLayout, normalizePickupLayout, RANDOMIZED_PICKUP_IDS, PICKUP_SLOTS } from "../js/pickup-layout.js";
import { STORAGE_CONTAINERS, STORAGE_CONTAINER_IDS, getStorageFurnitureId } from "../js/storage-data.js";
import { updateOutdoorArea } from "../js/outdoor.js";
import { World } from "../js/world.js";

globalThis.document = { addEventListener() {} };
globalThis.window = { addEventListener() {}, innerWidth: 1280, innerHeight: 720 };

function makeWorld(callbacks = {}, save = createNewSave()) {
    const materials = new Map();
    const loader = {
        getMaterial(key) {
            if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial());
            return Promise.resolve(materials.get(key));
        }
    };
    const world = new World(new THREE.Scene(), loader, callbacks);
    world.restore(save);
    return { world, materials };
}

function collectResolvedPickup(world, pickup) {
    if (pickup.containerPuzzle) {
        const puzzle = PUZZLES.find((entry) => entry.id === pickup.containerPuzzle);
        world.solvePuzzle(puzzle.id, puzzle.answer || puzzle.code);
    }
    if (pickup.containerId) world.setStorageOpen(pickup.containerId, true);
    return world.interact({ type: "pickup", id: pickup.id, pickup });
}

function disposeWorld(world, materials) {
    world.dispose();
    materials.forEach((material) => material.dispose());
}

function makePlayer(world, room = "foyer") {
    const camera = new THREE.PerspectiveCamera(74, 16 / 9, 0.1, 80);
    const player = new PlayerController(camera, world, { sensitivity: 1 });
    const save = createNewSave();
    save.player = { ...getDayCheckpoint(1), room, pitch: 0, stamina: 100 };
    if (room !== "foyer") save.player.position = [...ROOMS[room].checkpoint];
    player.restore(save);
    player.setEnabled(true);
    return { camera, player };
}

test("the catalog has unique keys, notes, five books and floor-aware rooms", () => {
    assert.equal(ROOM_IDS.length, 26);
    assert.equal(new Set(KEY_IDS).size, 5);
    assert.equal(new Set(CLUE_IDS).size, 5);
    assert.equal(new Set(BOOK_IDS).size, 5);
    assert.deepEqual(PICKUPS.filter((pickup) => pickup.type === "key").map((pickup) => pickup.item).sort(), [...KEY_IDS].sort());
    assert.deepEqual(PICKUPS.filter((pickup) => pickup.type === "clue").map((pickup) => pickup.item).sort(), [...CLUE_IDS].sort());
    assert.deepEqual(PICKUPS.filter((pickup) => pickup.type === "book").map((pickup) => pickup.item).sort(), [...BOOK_IDS].sort());

    const rooms = Object.values(ROOMS);
    rooms.forEach((room, index) => {
        assert.equal(getRoomAt(room.checkpoint[0], room.checkpoint[2], room.checkpoint[1]), room.id);
        rooms.slice(index + 1).forEach((other) => {
            if (room.floor !== other.floor) return;
            const overlapX = Math.min(room.maxX, other.maxX) - Math.max(room.minX, other.minX);
            const overlapZ = Math.min(room.maxZ, other.maxZ) - Math.max(room.minZ, other.minZ);
            assert.ok(overlapX <= 0 || overlapZ <= 0, `${room.id} overlaps ${other.id}`);
        });
    });

    [...FURNITURE, ...PICKUPS, ...CABINETS, ...HIDING_SPOTS].forEach((item) => {
        const room = ROOMS[item.room];
        assert.ok(room, `${item.id} references an unknown room`);
        const x = Array.isArray(item.position) ? item.position[0] : item.x;
        const z = Array.isArray(item.position) ? item.position[2] : item.z;
        assert.ok(x > room.minX && x < room.maxX, `${item.id} is outside ${room.id} horizontally`);
        assert.ok(z > room.minZ && z < room.maxZ, `${item.id} is outside ${room.id} vertically`);
    });
});

test("three above-ground floors and the basement use real floor-aware stairs", () => {
    assert.deepEqual([...new Set(Object.values(ROOMS).filter((room) => !room.outdoor).map((room) => room.floor))].sort(), [-1, 0, 1, 2]);
    assert.equal(STAIRS.length, 6);
    const { world, materials } = makeWorld();
    const { camera, player } = makePlayer(world);

    STAIRS.forEach((stair) => {
        player.teleport(stair.position, 0, stair.room);
        let completed = false;
        assert.equal(player.beginStairTraversal(stair, () => { completed = true; }), true);
        player.update(0.75);
        assert.equal(completed, false);
        player.update(0.75);
        assert.equal(completed, true);
        assert.deepEqual(camera.position.toArray(), stair.targetPosition);
        assert.equal(player.floorBaseY, ROOMS[stair.targetRoom].baseY);
    });

    assert.equal(getFloorForY(-2.55), -1);
    assert.equal(getFloorForY(1.65), 0);
    assert.equal(getFloorForY(5.85), 1);
    assert.equal(getFloorForY(10.05), 2);
    const upperFurniture = FURNITURE.find((item) => (
        ROOMS[item.room].floor === 1
        && !world.collides(item.x, item.z, 0.1, 1.65)
    ));
    assert.ok(upperFurniture);
    assert.equal(world.collides(upperFurniture.x, upperFurniture.z, 0.28, 1.65), false);
    assert.equal(world.collides(upperFurniture.x, upperFurniture.z, 0.28, 5.85), true);

    player.dispose();
    disposeWorld(world, materials);
});

test("upper-floor puzzles gate their books and concealed doors", () => {
    const legacySave = { ...createNewSave(), pickupLayout: createLegacyPickupLayout() };
    const { world, materials } = makeWorld({}, legacySave);
    const shelf = PUZZLES.find((puzzle) => puzzle.id === "libraryOrder");
    const seal = PUZZLES.find((puzzle) => puzzle.id === "observatorySymbols");
    const ledger = world.pickups.find((pickup) => pickup.id === "rainLedger");
    const ledgerPosition = new THREE.Vector3(ledger.position[0], ledger.position[1], ledger.position[2] - 0.7);
    const south = new THREE.Vector3(0, 0, 1);

    assert.notEqual(world.getInteraction(ledgerPosition, south)?.id, ledger.id);
    assert.equal(world.solvePuzzle(shelf.id, ["ASH", "BELL", "ROOT"]), false);
    assert.equal(world.solvePuzzle(shelf.id, shelf.answer), true);
    const ledgerInteraction = world.getInteraction(ledgerPosition, south);
    assert.equal(ledgerInteraction?.id, ledger.id);
    world.interact(ledgerInteraction);
    assert.ok(world.inventory.books.includes("rainLedger"));

    assert.equal(world.doorStates.atticGalleryDoor.unlocked, false);
    assert.equal(world.interactDoor("atticGalleryDoor").type, "locked");
    assert.equal(world.solvePuzzle(seal.id, seal.answer), true);
    assert.equal(world.doorStates.atticGalleryDoor.unlocked, true);

    const restored = normalizeSave({ ...createNewSave(), ...world.serialize() });
    assert.equal(restored.puzzles.libraryOrder, true);
    assert.equal(restored.puzzles.observatorySymbols, true);
    assert.ok(restored.unlockedDoors.includes("atticGalleryDoor"));
    disposeWorld(world, materials);
});
test("all five keys can be obtained without circular locked-room progression", () => {
    const { world, materials } = makeWorld();
    const reachedNodes = new Set(["foyer"]);
    const reachedRooms = new Set(["foyer"]);
    const queue = ["foyer"];
    while (queue.length) {
        const current = queue.shift();
        NAV_EDGES.forEach((edge) => {
            if (edge[0] !== current && edge[1] !== current) return;
            const next = edge[0] === current ? edge[1] : edge[0];
            if (reachedNodes.has(next)) return;
            if (edge[2] && DOORS.some((door) => door.id === edge[2]) && !world.doorStates[edge[2]].unlocked) return;
            reachedNodes.add(next);
            const point = NAV_NODES[next];
            const room = getRoomAt(point[0], point[1], point[2] ?? 1.65);
            if (room) reachedRooms.add(room);
            queue.push(next);
        });
    }

    for (let pass = 0; pass < KEY_IDS.length; pass += 1) {
        world.pickups.filter((pickup) => pickup.type === "key" && reachedRooms.has(pickup.room)).forEach((pickup) => {
            collectResolvedPickup(world, pickup);
        });
        DOORS.filter((door) => door.required && world.inventory.keys.includes(door.required)).forEach((door) => world.unlockDoor(door.id));
        reachedNodes.clear();
        reachedRooms.clear();
        reachedRooms.add("foyer");
        queue.length = 0;
        queue.push("foyer");
        reachedNodes.add("foyer");
        while (queue.length) {
            const current = queue.shift();
            NAV_EDGES.forEach((edge) => {
                if (edge[0] !== current && edge[1] !== current) return;
                const next = edge[0] === current ? edge[1] : edge[0];
                if (reachedNodes.has(next)) return;
                if (edge[2] && DOORS.some((door) => door.id === edge[2]) && !world.doorStates[edge[2]].unlocked) return;
                reachedNodes.add(next);
                const point = NAV_NODES[next];
                const room = getRoomAt(point[0], point[1], point[2] ?? 1.65);
                if (room) reachedRooms.add(room);
                queue.push(next);
            });
        }
    }

    assert.deepEqual([...world.inventory.keys].sort(), [...KEY_IDS].sort());
    assert.equal(world.doorStates.exitDoor.unlocked, true);
    assert.ok(reachedRooms.has("frontYard"));
    disposeWorld(world, materials);
});

test("notes and all five books are collectible and persist with useful text", () => {
    const { world, materials } = makeWorld();
    [...CLUE_IDS, ...BOOK_IDS].forEach((id) => {
        const pickup = world.pickups.find((entry) => entry.id === id);
        assert.equal(collectResolvedPickup(world, pickup).type, "pickup");
    });
    assert.deepEqual([...world.inventory.clues].sort(), [...CLUE_IDS].sort());
    assert.deepEqual([...world.inventory.books].sort(), [...BOOK_IDS].sort());
    assert.match(PICKUPS.find((pickup) => pickup.id === "kitchenNote").description, /3:17/);
    assert.match(PICKUPS.find((pickup) => pickup.id === "houseSecretsBook").description, /Every new night rearranges/);
    assert.match(PICKUPS.find((pickup) => pickup.id === "survivalBook").description, /Press Q to drop a spare battery/);

    const restored = normalizeSave({ ...createNewSave(), ...world.serialize() });
    assert.deepEqual(restored.inventory.clues, world.inventory.clues);
    assert.deepEqual(restored.inventory.books, world.inventory.books);
    disposeWorld(world, materials);
});

test("the archive cabinet rejects wrong codes and gates the final key", () => {
    const legacySave = { ...createNewSave(), pickupLayout: createLegacyPickupLayout() };
    const { world, materials } = makeWorld({}, legacySave);
    const cabinet = CABINETS[0];
    const cabinetPosition = new THREE.Vector3(cabinet.position[0], 1.65, cabinet.position[2] - 0.7);
    const south = new THREE.Vector3(0, 0, 1);
    assert.equal(world.getInteraction(cabinetPosition, south).type, "cabinet");
    assert.equal(world.solveCabinet(cabinet.id, "000"), false);
    assert.equal(world.puzzles[cabinet.id], false);

    const key = world.pickups.find((pickup) => pickup.id === "rustedKey");
    const keyPosition = new THREE.Vector3(key.position[0], key.position[1], key.position[2] - 0.7);
    assert.equal(world.getInteraction(keyPosition, new THREE.Vector3(0, 0, 1))?.type, "cabinet");
    assert.equal(world.solveCabinet(cabinet.id, cabinet.code), true);
    assert.equal(world.storageOpen.has("archive-cabinet"), true);
    const interaction = world.getInteraction(keyPosition, new THREE.Vector3(0, 0, 1));
    assert.equal(interaction.type, "pickup");
    assert.equal(interaction.id, "rustedKey");
    world.interact(interaction);
    assert.ok(world.inventory.keys.includes("rustedKey"));
    disposeWorld(world, materials);
});

test("hiding changes player and creature behavior and survives saving", () => {
    const { world, materials } = makeWorld();
    const { camera, player } = makePlayer(world, "bedroom");
    const spot = HIDING_SPOTS.find((entry) => entry.id === "underBed");
    camera.position.set(spot.returnPosition[0], 1.65, spot.returnPosition[2]);
    const interaction = world.getInteraction(camera.position, new THREE.Vector3(1, 0, 0));
    assert.equal(interaction.type, "hide");
    assert.equal(world.interact(interaction), null);
    world.enterHiding(interaction.id);
    player.setHidden(true, interaction.id);
    camera.position.set(...spot.position);
    const before = camera.position.clone();
    player.keys.add("KeyW");
    player.update(0.2);
    assert.deepEqual(camera.position.toArray(), before.toArray());
    assert.equal(world.getInteraction(camera.position, new THREE.Vector3()).type, "leave-hiding");

    const enemy = new Enemy(new THREE.Scene(), world, {}, {}, { graphics: "low" });
    enemy.position.set(spot.position[0], 0, spot.position[2]);
    enemy.activate();
    enemy.setEnabled(true);
    assert.equal(enemy.canSeePlayer(player, true), false);
    enemy.setState("search");
    let caught = 0;
    enemy.callbacks.onCatch = () => { caught += 1; };
    enemy.checkHidingSpots(0.01, player);
    enemy.checkHidingSpots(1.3, player);
    assert.equal(caught, 1);
    assert.deepEqual(enemy.position.toArray(), [spot.position[0], 0, spot.position[2]]);
    enemy.dispose();

    const save = createNewSave();
    save.player = { position: [...spot.position], yaw: spot.yaw, pitch: 0, room: "bedroom", stamina: 100 };
    const restored = normalizeSave({ ...save, ...world.serialize() });
    assert.equal(restored.hiding.spotId, spot.id);
    assert.deepEqual(restored.hiding.returnPosition, spot.returnPosition);

    world.leaveHiding();
    player.setHidden(false);
    assert.equal(world.hiding, null);
    player.dispose();
    disposeWorld(world, materials);
});

test("dropped batteries make noise, persist without duplication and can be recovered", () => {
    const drops = [];
    const { world, materials } = makeWorld({ onDrop: (item) => drops.push(item) });
    const battery = PICKUPS.find((pickup) => pickup.id === "batteryHall");
    world.interact({ type: "pickup", id: battery.id, pickup: battery });
    const dropped = world.dropBattery(new THREE.Vector3(0, 1.65, 7), new THREE.Vector3(0, 0, -1));
    assert.equal(world.inventory.batteries, 0);
    assert.equal(drops.length, 1);
    assert.ok(Math.abs(dropped.position[2] - 6.3) < 0.001);

    const saved = normalizeSave({ ...createNewSave(), ...world.serialize() });
    assert.equal(saved.inventory.batteries, 0);
    assert.equal(saved.droppedItems.length, 1);
    assert.deepEqual(saved.droppedItems[0].position, dropped.position);

    world.restore(saved);
    assert.equal(world.droppedItems.size, 1);
    const recovered = world.interact({ type: "dropped", id: dropped.id });
    assert.equal(recovered.type, "pickup");
    assert.equal(world.inventory.batteries, 1);
    assert.equal(world.droppedItems.size, 0);
    const recoveredSave = normalizeSave({ ...createNewSave(), ...world.serialize() });
    assert.equal(recoveredSave.inventory.batteries, 1);
    assert.equal(recoveredSave.droppedItems.length, 0);
    disposeWorld(world, materials);
});

test("four-day objectives and catch rules preserve Days 1-3 but fully reset Day 4", () => {
    assert.deepEqual(DAY_ENCOUNTER_TIMES, [600, 300, 180, 120]);
    assert.deepEqual([1, 2, 3, 4].map(getDayCheckpoint).map((checkpoint) => checkpoint.room), ["foyer", "bedroom", "cellar", "archive"]);
    assert.deepEqual([1, 2, 3, 4].map(getCatchRestartDay), [1, 2, 3, 1]);
    assert.deepEqual([1, 2, 3, 4].map(getDayEncounterTime), DAY_ENCOUNTER_TIMES);

    const objectiveState = {
        day: 3,
        inventory: { keys: [] },
        unlockedDoors: [],
        puzzles: {}
    };
    assert.equal(getObjective(objectiveState).id, "find-copper-key");
    objectiveState.inventory.keys.push("copperKey");
    assert.equal(getObjective(objectiveState).id, "unlock-kitchen");
    objectiveState.unlockedDoors.push("kitchenDoor");
    assert.equal(getObjective(objectiveState).id, "find-silver-key");
    objectiveState.inventory.keys.push("silverKey");
    assert.equal(getObjective(objectiveState).id, "unlock-archive");
    objectiveState.unlockedDoors.push("archiveDoor");
    assert.equal(getObjective(objectiveState), null);

    [1, 2, 3].forEach((day) => {
        const state = createNewSave("hard");
        state.day = day;
        state.dayElapsed = 42;
        state.inventory.keys = [...KEY_IDS];
        state.inventory.clues = [...CLUE_IDS];
        state.inventory.books = [...BOOK_IDS];
        state.collectedPickups = [...KEY_IDS, ...CLUE_IDS, ...BOOK_IDS];
        state.puzzles = Object.fromEntries(PUZZLES.map((puzzle) => [puzzle.id, true]));
        state.unlockedDoors = DOORS.map((door) => door.id);
        state.openDoors = DOORS.filter((door) => door.initialOpen || door.required).map((door) => door.id);
        state.droppedItems = [{ id: "drop-7", position: [0, 0.18, 6.3] }];
        const restart = createCatchRestart(state);
        assert.equal(restart.day, day);
        assert.equal(restart.lives, 2);
        assert.equal(restart.difficulty, "hard");
        assert.equal(restart.player.room, getDayCheckpoint(day).room);
        assert.equal(restart.dayElapsed, 0);
        assert.equal(restart.horror.appeared, false);
        assert.deepEqual(restart.inventory.keys, KEY_IDS);
        assert.deepEqual(restart.inventory.clues, CLUE_IDS);
        assert.deepEqual(restart.inventory.books, BOOK_IDS);
        assert.equal(restart.puzzles.archiveCabinet, true);
        assert.ok(restart.unlockedDoors.includes("exitDoor"));
        assert.deepEqual(restart.droppedItems, state.droppedItems);
    });

    const finalDay = createNewSave("hard");
    finalDay.day = 4;
    finalDay.inventory.keys = [...KEY_IDS];
    finalDay.inventory.clues = [...CLUE_IDS];
    finalDay.inventory.books = [...BOOK_IDS];
    finalDay.puzzles = Object.fromEntries(PUZZLES.map((puzzle) => [puzzle.id, true]));
    const reset = createCatchRestart(finalDay);
    assert.equal(reset.day, 1);
    assert.equal(reset.lives, 2);
    assert.equal(reset.difficulty, "hard");
    assert.deepEqual(reset.inventory, createNewSave("hard").inventory);
    assert.deepEqual(reset.puzzles, createNewSave("hard").puzzles);
    assert.deepEqual(reset.droppedItems, []);
    assert.equal(createCatchRestart({ ...finalDay, lives: 1 }), null);
});

test("day encounter timing uses per-day elapsed time rather than total run time", () => {
    const state = createNewSave();
    state.day = 2;
    state.elapsed = 5000;
    state.dayElapsed = 12;
    state.horror = { encounterAt: 9999, appeared: false };
    const restored = normalizeSave(state);
    assert.equal(restored.dayElapsed, 12);
    assert.equal(restored.horror.encounterAt, 300);
    assert.equal(restored.horror.appeared, false);
    restored.dayElapsed = 300;
    assert.equal(normalizeSave(restored).horror.appeared, true);

    const legacy = createNewSave();
    legacy.elapsed = 600;
    delete legacy.dayElapsed;
    assert.equal(normalizeSave(legacy).horror.appeared, true);

    const legacyCellar = createNewSave();
    legacyCellar.version = 6;
    legacyCellar.player = { position: [-8, 1.65, -8], yaw: 0, pitch: 0, room: "cellar", stamina: 100 };
    legacyCellar.checkpoint = { position: [-8, 1.65, -8], yaw: 0, room: "cellar" };
    const migrated = normalizeSave(legacyCellar);
    assert.ok(Math.abs(migrated.player.position[1] + 2.55) < 0.0001);
    assert.ok(Math.abs(migrated.checkpoint.position[1] + 2.55) < 0.0001);
});

test("sound investigation is bounded, non-teleporting and lost creatures begin searching", () => {
    const { world, materials } = makeWorld();
    const enemy = new Enemy(new THREE.Scene(), world, {}, {}, { graphics: "low" });
    enemy.position.set(0, 0, 0);
    enemy.activate();
    enemy.setEnabled(true);
    assert.equal(enemy.reactToSound({ x: 20, z: 0 }, 1, "drop"), false);
    assert.equal(enemy.reactToSound({ x: 5, z: 0 }, 1, "drop"), true);
    assert.equal(enemy.state, "investigate");
    assert.deepEqual(enemy.position.toArray(), [0, 0, 0]);
    assert.deepEqual(enemy.lastKnown.toArray(), [5, 0, 0]);

    enemy.setState("lost");
    enemy.lostTimer = 0;
    enemy.lastKnown = null;
    const { player } = makePlayer(world);
    player.setEnabled(false);
    enemy.update(1.3, player, false);
    assert.equal(enemy.state, "search");
    enemy.dispose();
    player.dispose();
    disposeWorld(world, materials);
});

test("every expanded room constructs, unloads and animates outdoor rain safely", async () => {
    const { world, materials } = makeWorld();
    for (const roomId of ROOM_IDS) await world.ensureRoom(roomId);
    assert.equal(world.loadedRooms.size, ROOM_IDS.length);
    assert.equal(world.storageVisuals.size, STORAGE_CONTAINERS.length);
    assert.equal(world.groups.get("guestRoom").name, "room-guestRoom");
    assert.equal(world.groups.get("storage").name, "room-storage");

    for (const roomId of ["frontYard", "backYard"]) {
        const group = world.groups.get(roomId);
        const rain = group.userData.rain;
        assert.equal(rain.geometry.attributes.position.count, 1300);
        assert.equal(rain.userData.speeds.length, 650);
        assert.ok(group.userData.trees.length > 2);
        assert.equal(group.userData.bushes.length, 26);
        assert.equal(group.userData.grass.length, 120);
        assert.ok(group.userData.leaves);
        assert.ok(group.userData.mist);
        const before = rain.geometry.attributes.position.array[1];
        const leafBefore = group.userData.leaves.geometry.attributes.position.array[0];
        updateOutdoorArea(group, 0.1, 0.1, { wind: 1, rain: 1, lightning: 1 });
        assert.notEqual(rain.geometry.attributes.position.array[1], before);
        assert.notEqual(group.userData.leaves.geometry.attributes.position.array[0], leafBefore);
        assert.notEqual(group.userData.trees[0].rotation.z, 0);
        assert.ok(group.userData.waterMaterial.emissiveIntensity > 3);
    }

    for (const roomId of ROOM_IDS) world.unloadRoom(roomId);
    assert.equal(world.loadedRooms.size, 0);
    assert.equal(world.groups.size, 0);
    disposeWorld(world, materials);
});

test("seeded pickup layouts are varied, unique, progression-safe and hide two keys", () => {
    const first = createPickupLayout(12345);
    assert.deepEqual(first, createPickupLayout(12345));
    assert.notDeepEqual(first, createPickupLayout(54321));
    assert.deepEqual(Object.keys(first.pickups).sort(), [...RANDOMIZED_PICKUP_IDS].sort());

    const roomRequirements = {
        bedroom: ["brassKey"],
        cellar: ["brassKey", "ironKey"],
        kitchen: ["brassKey", "ironKey", "copperKey"],
        archive: ["brassKey", "ironKey", "copperKey", "silverKey"]
    };
    for (let seed = 1; seed <= 60; seed += 1) {
        const layout = createPickupLayout(seed);
        const slots = new Set();
        const positions = new Set();
        let hiddenKeys = 0;
        RANDOMIZED_PICKUP_IDS.forEach((id) => {
            const placement = layout.pickups[id];
            const slot = PICKUP_SLOTS.find((entry) => entry.id === placement.slotId);
            assert.ok(slot, `${id} has no canonical slot`);
            assert.equal(slots.has(slot.id), false);
            assert.equal(positions.has(placement.position.join(":")), false);
            slots.add(slot.id);
            positions.add(placement.position.join(":"));
            assert.equal(placement.room, slot.room);
            assert.deepEqual(placement.position, [slot.position[0], ROOMS[slot.room].baseY + slot.position[1], slot.position[2]]);
            assert.ok(placement.position[0] > ROOMS[slot.room].minX && placement.position[0] < ROOMS[slot.room].maxX);
            assert.ok(placement.position[2] > ROOMS[slot.room].minZ && placement.position[2] < ROOMS[slot.room].maxZ);
            if (placement.containerId) {
                assert.ok(STORAGE_CONTAINER_IDS.includes(placement.containerId));
                assert.equal(STORAGE_CONTAINERS.find((entry) => entry.id === placement.containerId).room, placement.room);
            }
            if (KEY_IDS.includes(id)) {
                const keyIndex = KEY_IDS.indexOf(id);
                (roomRequirements[placement.room] || []).forEach((required) => {
                    assert.ok(KEY_IDS.indexOf(required) < keyIndex, `${id} cannot spawn before ${required}`);
                });
                if (slot.kind === "storage") hiddenKeys += 1;
            }
        });
        assert.ok(hiddenKeys >= 2, `seed ${seed} hid only ${hiddenKeys} keys`);
    }
});

test("CONTINUE preserves generated placements and version 6 saves keep legacy locations", () => {
    const state = createNewSave("hard", { layoutSeed: 987654 });
    const restored = normalizeSave(state);
    assert.deepEqual(restored.pickupLayout, state.pickupLayout);
    assert.equal(restored.layoutSeed, 987654);
    assert.deepEqual(normalizePickupLayout(restored.pickupLayout, 1), state.pickupLayout);

    const legacy = { ...state, version: 6 };
    delete legacy.pickupLayout;
    const migrated = normalizeSave(legacy);
    assert.equal(migrated.version, 7);
    assert.equal(migrated.layoutSeed, 0);
    assert.equal(migrated.pickupLayout.pickups.rustedKey.room, "archive");
    assert.equal(migrated.pickupLayout.pickups.rustedKey.containerPuzzle, "archiveCabinet");

    const damaged = {
        ...state,
        pickupLayout: {
            ...state.pickupLayout,
            pickups: {
                ...state.pickupLayout.pickups,
                brassKey: { ...state.pickupLayout.pickups.brassKey, position: [999, 999, 999] }
            }
        }
    };
    assert.deepEqual(normalizeSave(damaged).pickupLayout, createPickupLayout(state.layoutSeed));
});

test("storage gates hidden pickups, reports empty containers and persists open state", () => {
    const layout = createPickupLayout(4242);
    const save = { ...createNewSave(), pickupLayout: layout };
    const { world, materials } = makeWorld({}, save);
    const hidden = world.pickups.find((pickup) => pickup.containerId && !pickup.containerPuzzle);
    assert.ok(hidden);
    assert.equal(world.interact({ type: "pickup", id: hidden.id, pickup: hidden }), null);

    const opened = world.interactStorage(hidden.containerId);
    assert.equal(opened.type, "storage");
    assert.equal(opened.open, true);
    assert.match(opened.message, new RegExp(hidden.title));
    assert.equal(world.interact({ type: "pickup", id: hidden.id, pickup: hidden }).type, "pickup");
    assert.ok(world.collected.has(hidden.id));

    const empty = STORAGE_CONTAINERS.find((container) => (
        !world.storageOpen.has(container.id)
        && !world.pickups.some((pickup) => pickup.containerId === container.id && !world.collected.has(pickup.id))
    ));
    assert.ok(empty);
    const emptyResult = world.interactStorage(empty.id);
    assert.equal(emptyResult.open, true);
    assert.match(emptyResult.message, /Empty/);

    assert.equal(world.interactStorage("archive-cabinet").type, "locked");
    assert.equal(world.solvePuzzle("archiveCabinet", "317"), true);
    assert.equal(world.storageOpen.has("archive-cabinet"), true);

    const saved = normalizeSave({ ...createNewSave(), ...world.serialize() });
    assert.ok(saved.openContainers.includes(empty.id));
    assert.ok(saved.openContainers.includes("archive-cabinet"));
    assert.ok(saved.collectedPickups.includes(hidden.id));

    const restoredWorld = makeWorld({}, saved);
    assert.equal(restoredWorld.world.storageOpen.has(empty.id), true);
    assert.equal(restoredWorld.world.storageOpen.has("archive-cabinet"), true);
    assert.equal(restoredWorld.world.collected.has(hidden.id), true);
    assert.equal(restoredWorld.world.interact({ type: "pickup", id: hidden.id, pickup: hidden }), null);

    const invalidOpen = normalizeSave({
        ...saved,
        puzzles: { ...saved.puzzles, archiveCabinet: false },
        openContainers: [...saved.openContainers, "not-a-container", "archive-cabinet"]
    });
    assert.equal(invalidOpen.openContainers.includes("not-a-container"), false);
    assert.equal(invalidOpen.openContainers.includes("archive-cabinet"), false);

    disposeWorld(restoredWorld.world, restoredWorld.materials);
    disposeWorld(world, materials);
});

test("every storage registry entry maps to real furniture and animates after reload", async () => {
    STORAGE_CONTAINERS.forEach((container) => {
        assert.ok(ROOMS[container.room]);
        assert.ok(FURNITURE.some((item) => item.id === getStorageFurnitureId(container.id) && item.room === container.room));
        assert.ok(["slide", "swing", "lift"].includes(container.motion));
    });

    const { world, materials } = makeWorld();
    await world.ensureRoom("foyer");
    const drawer = STORAGE_CONTAINERS.find((container) => container.room === "foyer");
    const visual = world.storageVisuals.get(drawer.id);
    assert.ok(visual);
    const closedPosition = visual.pivot.position.clone();
    world.setStorageOpen(drawer.id, true);
    world.updateStorageVisuals(0.5);
    assert.ok(world.storageProgress.get(drawer.id) > 0.99);
    assert.notDeepEqual(visual.pivot.position.toArray(), closedPosition.toArray());

    world.unloadRoom("foyer");
    assert.equal(world.storageVisuals.has(drawer.id), false);
    assert.equal(world.storageProgress.has(drawer.id), false);
    await world.ensureRoom("foyer");
    const reopened = world.storageVisuals.get(drawer.id);
    assert.ok(reopened);
    assert.ok(reopened.pivot.position.distanceTo(closedPosition) > 0.4);
    disposeWorld(world, materials);
});

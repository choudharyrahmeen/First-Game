import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "../vendor/three.module.js";
import { AssetLoader } from "../js/asset-loader.js";
import { CreatureModel } from "../js/creature-model.js";
import { Enemy } from "../js/enemy.js";
import { GameEngine } from "../js/game-engine.js";
import { PlayerController } from "../js/player.js";
import { DOORS, KEY_IDS, NAV_EDGES, NAV_NODES, PUZZLES, ROOMS, STAIRS, WALLS, getRoomAt } from "../js/room-data.js";
import { createNewSave, normalizeSave } from "../js/save-manager.js";
import { UIManager } from "../js/ui-manager.js";
import { World } from "../js/world.js";
import { scaleBoxUVs } from "../js/geometry-utils.js";

globalThis.document = { addEventListener() {} };
globalThis.window = { addEventListener() {}, innerWidth: 1280, innerHeight: 720 };

function makeWorld(assetLoader = {}, callbacks = {}) {
    return new World(new THREE.Scene(), assetLoader, { onError() {}, ...callbacks });
}

function sharedMaterials() {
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

async function loadedWorld() {
    const materials = sharedMaterials();
    const loader = { getMaterial: async (key) => materials[key] };
    const world = makeWorld(loader);
    await world.ensureRoom("hall");
    return { world, materials };
}

function intersectsFloor(mesh, room, x, z, ceiling = false) {
    const originY = room.baseY + (ceiling ? -0.5 : 1);
    const raycaster = new THREE.Raycaster(
        new THREE.Vector3(x, originY, z),
        new THREE.Vector3(0, ceiling ? 1 : -1, 0)
    );
    return raycaster.intersectObject(mesh, false).length > 0;
}

test("box UVs scale with world dimensions on every face", () => {
    const geometry = scaleBoxUVs(new THREE.BoxGeometry(6, 3, 2), 6, 3, 2);
    const uv = geometry.attributes.uv;
    assert.ok(Math.abs(uv.getX(1) - 2 / 3) < 1e-6);
    assert.equal(uv.getY(1), 1);
    assert.equal(uv.getX(9), 2);
    assert.ok(Math.abs(uv.getY(9) - 2 / 3) < 1e-6);
    geometry.dispose();
});

test("floors and ceilings contain open stairwells and solid surrounding surfaces", async () => {
    const { world } = await loadedWorld();
    try {
        const upward = STAIRS.filter((stair) => stair.targetPosition[1] > stair.position[1]);
        assert.equal(upward.length, 3);
        for (const stair of upward) {
            const sourceRoom = ROOMS[stair.room];
            const targetRoom = ROOMS[stair.targetRoom];
            const x = (stair.position[0] + stair.targetPosition[0]) / 2;
            const z = (stair.position[2] + stair.targetPosition[2]) / 2;
            const sourceGroup = new THREE.Group();
            sourceGroup.position.y = sourceRoom.baseY;
            world.buildFloorAndCeiling(sourceGroup, sourceRoom, sharedMaterials());
            const targetGroup = new THREE.Group();
            targetGroup.position.y = targetRoom.baseY;
            world.buildFloorAndCeiling(targetGroup, targetRoom, sharedMaterials());
            sourceGroup.updateMatrixWorld(true);
            targetGroup.updateMatrixWorld(true);
            assert.equal(intersectsFloor(sourceGroup.children[1], sourceRoom, x, z, true), false);
            assert.equal(intersectsFloor(targetGroup.children[0], targetRoom, x, z), false);
            const sourceSolidX = (sourceRoom.minX + sourceRoom.maxX) / 2;
            const sourceSolidZ = (sourceRoom.minZ + sourceRoom.maxZ) / 2;
            const targetSolidX = (targetRoom.minX + targetRoom.maxX) / 2;
            const targetSolidZ = (targetRoom.minZ + targetRoom.maxZ) / 2;
            assert.equal(intersectsFloor(sourceGroup.children[0], sourceRoom, sourceSolidX, sourceSolidZ), true);
            assert.equal(intersectsFloor(targetGroup.children[1], targetRoom, targetSolidX, targetSolidZ, true), true);
            sourceGroup.children.forEach((mesh) => mesh.geometry.dispose());
            targetGroup.children.forEach((mesh) => mesh.geometry.dispose());
        }
        const cellarStair = STAIRS.find((stair) => stair.id === "cellarStairDown");
        const hallGroup = new THREE.Group();
        hallGroup.position.y = ROOMS.hall.baseY;
        world.buildFloorAndCeiling(hallGroup, ROOMS.hall, sharedMaterials());
        hallGroup.updateMatrixWorld(true);
        assert.equal(intersectsFloor(hallGroup.children[0], ROOMS.hall, cellarStair.position[0], cellarStair.position[2]), false);
        assert.equal(intersectsFloor(hallGroup.children[0], ROOMS.hall, 0, -2), true);
        hallGroup.children.forEach((mesh) => mesh.geometry.dispose());
    } finally {
        world.dispose();
    }
});

test("stair traversal moves through the landing and ends at the target eye height", async () => {
    const { world } = await loadedWorld();
    const camera = new THREE.PerspectiveCamera();
    const player = new PlayerController(camera, world, { sensitivity: 1 });
    try {
        const stair = STAIRS.find((entry) => entry.id === "mainStairUp");
        player.teleport(stair.position, 0, stair.room);
        let completed = false;
        assert.equal(player.beginStairTraversal(stair, () => { completed = true; }), true);
        player.update(0.725);
        assert.ok(camera.position.z < stair.position[2] - 0.5);
        assert.ok(camera.position.y > stair.position[1] + 0.5);
        player.update(0.725);
        assert.equal(completed, true);
        assert.deepEqual(camera.position.toArray(), stair.targetPosition);
    } finally {
        player.dispose();
        world.dispose();
    }
});

test("current saves enforce room floors and accept positions on a stair run", () => {
    const save = createNewSave();
    save.player = { position: [8, 1.65, 3], yaw: 0, pitch: 0, room: "upperBathroom", stamina: 100 };
    assert.equal(normalizeSave(save), null);
    save.player.position = [2.7, 3.75, -3.61];
    assert.ok(normalizeSave(save));
    save.player.position = [99, 3.75, 99];
    assert.equal(normalizeSave(save), null);
});

test("legacy cellar saves retain their room and receive the correct floor height", () => {
    const save = createNewSave();
    save.version = 6;
    save.player = { position: [-8, 1.65, -8], yaw: 0, pitch: 0, room: "cellar", stamina: 100 };
    save.checkpoint = { position: [-8, 1.65, -8], room: "cellar", yaw: 0 };
    const restored = normalizeSave(save);
    assert.ok(restored);
    assert.ok(Math.abs(restored.player.position[1] + 2.55) < 1e-6);
    assert.ok(Math.abs(restored.checkpoint.position[1] + 2.55) < 1e-6);
});

test("color and bump textures are separate and use the correct color spaces", async () => {
    const previousDocument = globalThis.document;
    const previousLoadAsync = THREE.TextureLoader.prototype.loadAsync;
    let loads = 0;
    const context = {
        fillStyle: "",
        strokeStyle: "",
        lineWidth: 1,
        fillRect() {},
        strokeRect() {},
        beginPath() {},
        closePath() {},
        moveTo() {},
        lineTo() {},
        bezierCurveTo() {},
        arc() {},
        fill() {},
        stroke() {},
        save() {},
        restore() {},
        createRadialGradient: () => ({ addColorStop() {} }),
        createLinearGradient: () => ({ addColorStop() {} })
    };
    globalThis.document = {
        createElement: () => ({
            width: 0,
            height: 0,
            getContext: () => context,
            toDataURL: () => "data:image/png;base64,"
        })
    };
    THREE.TextureLoader.prototype.loadAsync = function () {
        loads += 1;
        return Promise.resolve(new THREE.Texture());
    };
    const loader = new AssetLoader({ quality: "low" });
    try {
        const material = await loader.getMaterial("floor");
        assert.ok(material.map);
        assert.ok(material.bumpMap);
        assert.notEqual(material.map, material.bumpMap);
        assert.equal(material.map.colorSpace, THREE.SRGBColorSpace);
        assert.equal(material.bumpMap.colorSpace, THREE.NoColorSpace);
        assert.equal(await loader.getBumpTexture("floor"), material.bumpMap);
        assert.equal(loads, 1);
        assert.equal(loader.getStats().bumpTextures, 1);
    } finally {
        loader.dispose();
        THREE.TextureLoader.prototype.loadAsync = previousLoadAsync;
        globalThis.document = previousDocument;
    }
});

test("unloading a room invalidates an in-flight asynchronous build", async () => {
    let release;
    const pending = new Promise((resolve) => { release = resolve; });
    const world = makeWorld({ getMaterial: () => pending });
    const loading = world.ensureRoom("hall");
    world.unloadRoom("hall");
    release(sharedMaterials());
    assert.equal(await loading, null);
    assert.equal(world.groups.has("hall"), false);
    assert.equal(world.loadedRooms.has("hall"), false);
    assert.equal(world.loadingRooms.has("hall"), false);
    world.dispose();
});

test("failed room builds dispose cloned materials and clear door references", async () => {
    const world = makeWorld({ getMaterial: async (key) => sharedMaterials()[key] });
    const originalWindows = world.buildWindows.bind(world);
    const disposed = [];
    world.buildWindows = (group, room, materials, rainMaterial) => {
        originalWindows(group, room, materials, rainMaterial);
        for (const material of group.userData.disposableMaterials || []) {
            const dispose = material.dispose.bind(material);
            material.dispose = () => { disposed.push(material); dispose(); };
        }
    };
    world.buildFurniture = () => { throw new Error("audit failure"); };
    await assert.rejects(world.ensureRoom("foyer"), /audit failure/);
    assert.ok(disposed.length > 0);
    assert.equal(world.doorVisuals.has("hallDoor"), false);
    assert.equal(world.doorVisuals.has("exitDoor"), false);
    assert.equal(world.groups.has("foyer"), false);
    world.dispose();
});

test("reattaching touch controls replaces old listeners instead of duplicating them", () => {
    const elements = new Map();
    const createElement = () => {
        const element = new EventTarget();
        element.style = {};
        element.classList = { add() {}, remove() {} };
        element.setPointerCapture = () => {};
        element.getBoundingClientRect = () => ({ left: 0, top: 0, width: 160, height: 160 });
        return element;
    };
    const ui = Object.create(UIManager.prototype);
    ui.touchAbort = new AbortController();
    ui.root = { querySelector: (selector) => {
        if (!elements.has(selector)) elements.set(selector, createElement());
        return elements.get(selector);
    } };
    const first = [];
    const second = [];
    const makePlayer = (calls) => ({
        setTouchMove: (x, y) => calls.push([x, y]),
        setTouchSprint() {},
        setTouchCrouch() {},
        addLook() {}
    });
    ui.attachTouchControls(makePlayer(first));
    ui.attachTouchControls(makePlayer(second));
    const event = new Event("pointerdown", { cancelable: true });
    Object.assign(event, { pointerId: 1, clientX: 140, clientY: 80 });
    elements.get("#touch-move-zone").dispatchEvent(event);
    assert.equal(first.length, 0);
    assert.equal(second.length, 1);
    ui.touchAbort.abort();
});

test("enemy navigation respects every expanded room door", async () => {
    const { world } = await loadedWorld();
    const enemy = new Enemy(new THREE.Scene(), world, {});
    try {
        const doors = {
            upperNurseryCenter: "upperNurseryDoor",
            upperSuiteCenter: "upperSuiteDoor",
            upperBathroomCenter: "upperBathroomDoor",
            upperCorridorCenter: "upperCorridorDoor",
            galleryCenter: "galleryDoor",
            linenCenter: "linenDoor",
            observatoryCenter: "observatoryDoor",
            atticBedroomCenter: "atticBedroomDoor",
            thirdBathroomCenter: "thirdBathroomDoor",
            atticGalleryCenter: "atticGalleryDoor",
            backYardCenter: "garageExit",
            frontYardCenter: "exitDoor"
        };
        for (const [node, door] of Object.entries(doors)) {
            assert.ok(NAV_NODES[node], node);
            world.doorStates[door].unlocked = false;
            world.doorStates[door].open = false;
            assert.equal(enemy.isNodeAccessible(node), false, node);
            world.doorStates[door].unlocked = true;
            world.doorStates[door].open = true;
            assert.equal(enemy.isNodeAccessible(node), true, node);
        }
    } finally {
        enemy.dispose();
        world.dispose();
    }
});

test("encounter placement falls back to safe same-floor nodes", async () => {
    const { world } = await loadedWorld();
    const enemy = new Enemy(new THREE.Scene(), world, {});
    const node = [12, 0, 5.85];
    NAV_NODES.auditEncounter = node;
    enemy.isNodeAccessible = (id) => id === "auditEncounter";
    try {
        assert.equal(enemy.placeForEncounter(new THREE.Vector3(8, 5.85, 3)), true);
        assert.ok(Math.abs(enemy.position.y - 4.2) < 1e-6);
        assert.equal(enemy.position.x, 12);
        assert.equal(enemy.position.z, 0);
        assert.equal(getRoomAt(enemy.position.x, enemy.position.z, enemy.position.y + 1.65), "upperBathroom");
    } finally {
        delete NAV_NODES.auditEncounter;
        enemy.dispose();
        world.dispose();
    }
});

test("outdoor colliders register once and remain stable after room reloads", async () => {
    const materials = sharedMaterials();
    const world = makeWorld({ getMaterial: async (key) => materials[key] });
    try {
        await world.ensureRoom("frontYard");
        assert.equal(world.collides(8.5, 20, 0.32, 1.65), true);
        const count = world.colliders.length;
        world.unloadRoom("frontYard");
        await world.ensureRoom("frontYard");
        assert.equal(world.colliders.length, count);
        assert.equal(world.collides(8.5, 20, 0.32, 1.65), true);
    } finally {
        world.dispose();
    }
});

test("creature shadows follow the creature onto upper floors", () => {
    const root = new THREE.Group();
    root.position.set(0, 4.2, 0);
    const model = new CreatureModel(root, { graphics: "low", seed: 42 });
    try {
        model.update(0.016, { enemyState: "idle", moving: false, yaw: 0 });
        root.updateMatrixWorld(true);
        const position = model.shadow.getWorldPosition(new THREE.Vector3());
        assert.ok(Math.abs(position.y - 4.212) < 0.0001);
    } finally {
        model.dispose();
    }
});

test("shadow setting changes recompile materials only when the mode changes", () => {
    const previousWindow = globalThis.window;
    globalThis.window = { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1 };
    const material = new THREE.MeshStandardMaterial();
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(), material);
    const scene = new THREE.Scene();
    scene.add(mesh);
    const engine = Object.create(GameEngine.prototype);
    Object.assign(engine, {
        touchMode: false,
        shadowsEnabled: true,
        renderer: { shadowMap: {}, setPixelRatio() {}, setSize() {} },
        scene,
        ui: { setDifficulty() {} }
    });
    try {
        engine.applySettings({ graphics: "medium", difficulty: "easy" });
        assert.equal(material.version, 0);
        engine.applySettings({ graphics: "low", difficulty: "easy" });
        assert.ok(material.version > 0);
        const changedVersion = material.version;
        engine.applySettings({ graphics: "low", difficulty: "easy" });
        assert.equal(material.version, changedVersion);
    } finally {
        globalThis.window = previousWindow;
        material.dispose();
        mesh.geometry.dispose();
    }
});

test("storage walls do not retain the removed cellar panel opening", () => {
    assert.equal(WALLS.some((wall) => wall.openings?.some((opening) => opening.door === "cellarPanel" && wall.room === "storage")), false);
});

test("one hundred NEW GAME layouts are completable and survive exact JSON round trips", () => {
    for (let seed = 1; seed <= 100; seed += 1) {
        const materials = new Map();
        const world = new World(new THREE.Scene(), {
            getMaterial(key) {
                if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial());
                return Promise.resolve(materials.get(key));
            }
        });
        try {
            const save = createNewSave("medium", { layoutSeed: seed });
            const restored = normalizeSave(JSON.parse(JSON.stringify(save)));
            assert.deepEqual(restored.pickupLayout, save.pickupLayout, `seed ${seed} layout changed`);
            world.restore(restored);

            const reachableRooms = () => {
                const rooms = new Set(["foyer"]);
                const nodes = new Set(["foyer"]);
                const queue = ["foyer"];
                while (queue.length) {
                    const current = queue.shift();
                    for (const edge of NAV_EDGES) {
                        if (edge[0] !== current && edge[1] !== current) continue;
                        const next = edge[0] === current ? edge[1] : edge[0];
                        if (nodes.has(next)) continue;
                        if (edge[2] && DOORS.some((door) => door.id === edge[2]) && !world.doorStates[edge[2]].unlocked) continue;
                        nodes.add(next);
                        const point = NAV_NODES[next];
                        const room = getRoomAt(point[0], point[1], point[2] ?? 1.65);
                        if (room) rooms.add(room);
                        queue.push(next);
                    }
                }
                return rooms;
            };

            for (let pass = 0; pass < KEY_IDS.length; pass += 1) {
                const rooms = reachableRooms();
                for (const pickup of world.pickups.filter((entry) => entry.type === "key" && rooms.has(entry.room))) {
                    if (world.collected.has(pickup.id)) continue;
                    if (pickup.containerPuzzle) {
                        const puzzle = PUZZLES.find((entry) => entry.id === pickup.containerPuzzle);
                        world.solvePuzzle(puzzle.id, puzzle.answer || puzzle.code);
                    }
                    if (pickup.containerId) world.setStorageOpen(pickup.containerId, true);
                    const result = world.interact({ type: "pickup", id: pickup.id, pickup });
                    assert.ok(result, `seed ${seed}: ${pickup.id} unavailable (collected=${world.collected.has(pickup.id)}, open=${world.storageOpen.has(pickup.containerId)}, puzzle=${pickup.containerPuzzle}:${world.puzzles[pickup.containerPuzzle]})`);
                    assert.equal(result.type, "pickup", `seed ${seed}: ${pickup.id}`);
                }
                DOORS.filter((door) => door.required && world.inventory.keys.includes(door.required)).forEach((door) => world.unlockDoor(door.id));
            }

            assert.deepEqual([...world.inventory.keys].sort(), [...KEY_IDS].sort(), `seed ${seed} missing keys`);
            assert.equal(world.doorStates.exitDoor.unlocked, true, `seed ${seed} exit locked`);
            assert.ok(reachableRooms().has("frontYard"), `seed ${seed} exit unreachable`);

            const completedSave = normalizeSave({ ...createNewSave("medium", { layoutSeed: seed }), ...world.serialize() });
            const completedRoundTrip = normalizeSave(JSON.parse(JSON.stringify(completedSave)));
            assert.deepEqual(completedRoundTrip.pickupLayout, save.pickupLayout, `seed ${seed} collected layout changed`);
            assert.deepEqual(completedRoundTrip.collectedPickups.sort(), completedSave.collectedPickups.sort(), `seed ${seed} collection changed`);
        } finally {
            world.dispose();
            materials.forEach((material) => material.dispose());
        }
    }
});

import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import * as THREE from "../vendor/three.module.js";
import { AssetLoader } from "../js/asset-loader.js";
import { World } from "../js/world.js";

const gradient = { addColorStop() {} };
const context = {
    fillRect() {},
    beginPath() {},
    arc() {},
    fill() {},
    moveTo() {},
    lineTo() {},
    stroke() {},
    bezierCurveTo() {},
    createRadialGradient: () => gradient,
    createLinearGradient: () => gradient
};
const canvas = {
    width: 256,
    height: 256,
    getContext: () => context,
    toDataURL: () => "data:image/png;base64,eA=="
};
globalThis.document = { createElement: () => canvas };

const flush = () => new Promise((resolve) => setImmediate(resolve));

test("the menu bootstrap does not import Three.js or the game engine", async () => {
    const source = await readFile(new URL("../game.js", import.meta.url), "utf8");
    assert.doesNotMatch(source, /from\s+["'](?:three|\.\/vendor\/three)/);
    assert.doesNotMatch(source, /from\s+["']\.\/js\/game-engine\.js/);
    assert.match(source, /await import\(["']\.\/js\/game-engine\.js["']\)/);
});

test("procedural textures and materials are cached without duplicate requests", async () => {
    const original = THREE.TextureLoader.prototype.loadAsync;
    let requests = 0;
    THREE.TextureLoader.prototype.loadAsync = async function () {
        requests += 1;
        return new THREE.Texture();
    };
    try {
        const loader = new AssetLoader({ quality: "low" });
        const first = loader.getMaterial("floor");
        const duplicate = loader.getMaterial("floor");
        assert.equal(first, duplicate);
        const material = await first;
        assert.equal(await loader.getMaterial("floor"), material);
        assert.equal(requests, 1);
        assert.equal(loader.getStats().textures, 1);
        loader.dispose();
    } finally {
        THREE.TextureLoader.prototype.loadAsync = original;
    }
});

test("rooms load only when approached and can be unloaded", async () => {
    const materials = new Map();
    const loader = {
        getMaterial(key) {
            if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial());
            return Promise.resolve(materials.get(key));
        }
    };
    const world = new World(new THREE.Scene(), loader);
    await world.ensureRoom("foyer");
    assert.deepEqual(world.getStats().loadedRooms, ["foyer"]);

    world.update(0.016, new THREE.Vector3(0, 1.65, 7));
    await flush();
    await flush();
    assert.equal(world.loadedRooms.has("hall"), false);

    world.update(0.016, new THREE.Vector3(0, 1.65, 4));
    for (let attempt = 0; attempt < 120 && !world.loadedRooms.has("hall"); attempt += 1) await flush();
    assert.equal(world.loadedRooms.has("hall"), true);

    world.unloadRoom("hall");
    assert.equal(world.loadedRooms.has("hall"), false);
    world.dispose();
    materials.forEach((material) => material.dispose());
});

test("partially constructed room geometry is disposed when building fails", async () => {
    const materials = new Map();
    const loader = {
        getMaterial(key) {
            if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial());
            return Promise.resolve(materials.get(key));
        }
    };
    const world = new World(new THREE.Scene(), loader);
    const geometry = new THREE.BufferGeometry();
    const material = new THREE.MeshBasicMaterial();
    let disposed = false;
    geometry.dispose = () => { disposed = true; };
    world.buildFurniture = (group) => {
        group.add(new THREE.Mesh(geometry, material));
        throw new Error("build failed");
    };

    await assert.rejects(world.ensureRoom("study"), /build failed/);
    assert.equal(disposed, true);
    assert.equal(world.loadedRooms.has("study"), false);
    assert.equal(world.loadingRooms.has("study"), false);
    world.dispose();
    materials.forEach((entry) => entry.dispose());
    material.dispose();
});

test("every room can be constructed and disposed without missing materials", async () => {
    const materials = new Map();
    const loader = {
        getMaterial(key) {
            if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial());
            return Promise.resolve(materials.get(key));
        }
    };
    const world = new World(new THREE.Scene(), loader);
    for (const roomId of ["foyer", "hall", "study", "living", "bedroom", "cellar"]) {
        await world.ensureRoom(roomId);
    }
    assert.equal(world.loadedRooms.size, 6);
    world.update(2.1, new THREE.Vector3(8, 1.65, -7));
    assert.equal(world.loadedRooms.has("study"), false);
    assert.equal(world.loadedRooms.has("cellar"), false);
    assert.equal(world.loadedRooms.has("bedroom"), true);
    world.dispose();
    materials.forEach((material) => material.dispose());
});

import * as THREE from "../vendor/three.module.js";
import {
    DOORS,
    FURNITURE,
    HIDING_SPOTS,
    PICKUPS,
    PUZZLES,
    ROOMS,
    ROOM_IDS,
    STAIRS,
    WALLS,
    createDoorStates,
    distanceToRoom,
    getFloorBaseY,
    getFloorForY,
    getRoomAt
} from "./room-data.js";
import { buildOutdoorArea, updateOutdoorArea } from "./outdoor.js";
import { scaleBoxUVs } from "./geometry-utils.js";
import {
    createLegacyPickupLayout,
    normalizePickupLayout,
    resolvePickup
} from "./pickup-layout.js";
import { STORAGE_CONTAINERS, getStorageContainer, getStorageFurnitureId } from "./storage-data.js";

const WALL_HEIGHT = 3.6;
const WALL_THICKNESS = 0.24;
const KEY_NAMES = Object.fromEntries(PICKUPS.filter((pickup) => pickup.type === "key").map((pickup) => [pickup.item, pickup.title]));
const DOOR_MIN_DAY = {
    cellarDoor: 2,
    kitchenDoor: 3,
    archiveDoor: 3,
    exitDoor: 4
};

function seededRandom(seed) {
    let value = seed >>> 0;
    return () => {
        value = (value * 1664525 + 1013904223) >>> 0;
        return value / 4294967296;
    };
}

function yieldFrame() {
    return new Promise((resolve) => {
        if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => resolve());
        else if (typeof setImmediate === "function") setImmediate(resolve);
        else setTimeout(resolve, 0);
    });
}

function wallSegments(wall) {
    const openings = [...(wall.openings || [])].sort((a, b) => a.center - b.center);
    const segments = [];
    let cursor = wall.start;
    openings.forEach((opening) => {
        const start = opening.center - opening.width / 2;
        const end = opening.center + opening.width / 2;
        if (start > cursor) segments.push([cursor, start]);
        cursor = Math.max(cursor, end);
    });
    if (cursor < wall.end) segments.push([cursor, wall.end]);
    return segments;
}

function stairHolesFor(room, surface) {
    return STAIRS
        .filter((stair) => stair.targetPosition[1] > stair.position[1])
        .filter((stair) => surface === "ceiling" ? stair.room === room.id : stair.targetRoom === room.id)
        .map((stair) => ({
            minX: stair.position[0] - 1,
            maxX: stair.position[0] + 1,
            minZ: Math.min(stair.position[2], stair.targetPosition[2]) - 0.18,
            maxZ: Math.max(stair.position[2], stair.targetPosition[2]) + 0.18
        }))
        .filter((hole) => hole.maxX > room.minX + 0.06
            && hole.minX < room.maxX - 0.06
            && hole.maxZ > room.minZ + 0.06
            && hole.minZ < room.maxZ - 0.06)
        .map((hole) => ({
            minX: Math.max(hole.minX, room.minX + 0.06),
            maxX: Math.min(hole.maxX, room.maxX - 0.06),
            minZ: Math.max(hole.minZ, room.minZ + 0.06),
            maxZ: Math.min(hole.maxZ, room.maxZ - 0.06)
        }));
}

function createFloorGeometry(room, holes, ceiling = false) {
    const minX = room.minX + 0.06;
    const maxX = room.maxX - 0.06;
    const minZ = room.minZ + 0.06;
    const maxZ = room.maxZ - 0.06;
    const localY = (z) => ceiling ? z : -z;
    const shape = new THREE.Shape();
    shape.moveTo(minX, localY(minZ));
    shape.lineTo(maxX, localY(minZ));
    shape.lineTo(maxX, localY(maxZ));
    shape.lineTo(minX, localY(maxZ));
    shape.closePath();
    holes.forEach((hole) => {
        const path = new THREE.Path();
        path.moveTo(hole.minX, localY(hole.minZ));
        path.lineTo(hole.minX, localY(hole.maxZ));
        path.lineTo(hole.maxX, localY(hole.maxZ));
        path.lineTo(hole.maxX, localY(hole.minZ));
        path.closePath();
        shape.holes.push(path);
    });
    const geometry = new THREE.ShapeGeometry(shape);
    const positions = geometry.attributes.position;
    const uv = geometry.attributes.uv;
    for (let index = 0; index < uv.count; index += 1) {
        uv.setXY(index, positions.getX(index) / 3, positions.getY(index) / 3);
    }
    uv.needsUpdate = true;
    return geometry;
}

function doorOpenSign(door) {
    if (door.axis === "x") return -1;
    return door.fixed < 0 ? 1 : -1;
}

export class World {
    constructor(scene, assetLoader, callbacks = {}) {
        this.scene = scene;
        this.assetLoader = assetLoader;
        this.callbacks = {
            onPickup: () => {},
            onDoorChange: () => {},
            onRoomChange: () => {},
            onHidingChange: () => {},
            onStorageChange: () => {},
            onDrop: () => {},
            onAreaLoading: () => {},
            onError: () => {},
            ...callbacks
        };
        this.groups = new Map();
        this.loadingRooms = new Map();
        this.roomGenerations = new Map();
        this.loadedRooms = new Set();
        this.doorVisuals = new Map();
        this.pickupVisuals = new Map();
        this.pickupLayout = createLegacyPickupLayout();
        this.pickups = PICKUPS.map((pickup) => resolvePickup(pickup, this.pickupLayout));
        this.storageOpen = new Set();
        this.storageVisuals = new Map();
        this.storageProgress = new Map();
        this.droppedItems = new Map();
        this.dropCounter = 0;
        this.roomLights = new Map();
        this.dustGroups = new Map();
        this.flickerUntil = new Map();
        this.colliders = [];
        this.doorColliders = new Map();
        this.threat = 0;
        this.weather = { rain: 1, wind: 0.55, lightning: 0 };
        this.doorStates = createDoorStates();
        this.currentDay = 1;
        this.doorAngles = Object.fromEntries(DOORS.map((door) => [
            door.id,
            door.initialOpen ? doorOpenSign(door) * Math.PI / 2 : 0
        ]));
        this.collected = new Set();
        this.inventory = { keys: [], clues: [], books: [], batteries: 0 };
        this.puzzles = Object.fromEntries(PUZZLES.map((puzzle) => [puzzle.id, false]));
        this.objectives = new Set();
        this.hiding = null;
        this.currentRoom = null;
        this.time = 0;
        this.unloadTimer = 0;
        this.windowWeatherTimer = 0;
        this.visualTimer = 0;
        this.outdoorTimer = 0;
        this.preloadTimer = 0;
        this.lightBudgetTimer = 0;
        this.nearRooms = new Set();
        this.lightBudgetSize = 4;
        this.lightWorld = new THREE.Vector3();
        this.disposed = false;

        this.webMaterial = new THREE.LineBasicMaterial({
            color: 0xb7b2a6,
            transparent: true,
            opacity: 0.2,
            depthWrite: false
        });
        this.dustMaterial = new THREE.PointsMaterial({
            color: 0xc8bfae,
            size: 0.027,
            transparent: true,
            opacity: 0.34,
            depthWrite: false,
            sizeAttenuation: true
        });
        this.bulbMaterial = new THREE.MeshStandardMaterial({
            color: 0xffd29a,
            emissive: 0xffb45e,
            emissiveIntensity: 2.2,
            roughness: 0.4
        });
        this.pickupMaterials = {
            brass: new THREE.MeshStandardMaterial({ color: 0xc7a24a, metalness: 0.72, roughness: 0.3 }),
            iron: new THREE.MeshStandardMaterial({ color: 0x858a8c, metalness: 0.7, roughness: 0.42 }),
            rust: new THREE.MeshStandardMaterial({ color: 0x8a4c32, metalness: 0.45, roughness: 0.72 }),
            copper: new THREE.MeshStandardMaterial({ color: 0xb96f43, metalness: 0.72, roughness: 0.34 }),
            silver: new THREE.MeshStandardMaterial({ color: 0xd7dee0, metalness: 0.82, roughness: 0.22 }),
            battery: new THREE.MeshStandardMaterial({ color: 0x26332c, metalness: 0.25, roughness: 0.65 }),
            batteryCap: new THREE.MeshStandardMaterial({ color: 0xa6a19a, metalness: 0.8, roughness: 0.3 })
        };
        this.rainMaterial = new THREE.LineBasicMaterial({
            color: 0xa9c1d4,
            transparent: true,
            opacity: 0.24,
            depthWrite: false
        });
        this.buildColliders();
        DOORS.forEach((door) => this.doorColliders.set(door.id, this.getDoorCollider(door)));
        this.collidersByFloor = new Map();
        this.colliders.forEach((collider) => {
            const bucket = this.collidersByFloor.get(collider.floor);
            if (bucket) bucket.push(collider);
            else this.collidersByFloor.set(collider.floor, [collider]);
        });
        this.doorCollidersByFloor = new Map();
        DOORS.forEach((door) => {
            const floor = ROOMS[door.room].floor;
            const record = { door, collider: this.doorColliders.get(door.id) };
            const bucket = this.doorCollidersByFloor.get(floor);
            if (bucket) bucket.push(record);
            else this.doorCollidersByFloor.set(floor, [record]);
        });
    }

    buildColliders() {
        WALLS.forEach((wall) => {
            wallSegments(wall).forEach(([start, end], index) => {
                const center = (start + end) / 2;
                const length = end - start;
                if (wall.axis === "x") {
                    this.colliders.push({
                        id: `${wall.id}-${index}`,
                        type: "wall",
                        floor: ROOMS[wall.room].floor,
                        minX: start,
                        maxX: end,
                        minZ: wall.fixed - WALL_THICKNESS / 2,
                        maxZ: wall.fixed + WALL_THICKNESS / 2
                    });
                } else {
                    this.colliders.push({
                        id: `${wall.id}-${index}`,
                        type: "wall",
                        floor: ROOMS[wall.room].floor,
                        minX: wall.fixed - WALL_THICKNESS / 2,
                        maxX: wall.fixed + WALL_THICKNESS / 2,
                        minZ: start,
                        maxZ: end
                    });
                }
                void center;
                void length;
            });
        });
        FURNITURE.forEach((item) => {
            this.colliders.push({
                id: item.id,
                type: "furniture",
                floor: ROOMS[item.room].floor,
                minX: item.x - item.w / 2,
                maxX: item.x + item.w / 2,
                minZ: item.z - item.d / 2,
                maxZ: item.z + item.d / 2
            });
        });
    }

    getDoor(id) {
        return DOORS.find((door) => door.id === id);
    }

    getStorage(id) {
        return getStorageContainer(id);
    }

    getDoorCollider(door) {
        if (door.axis === "x") {
            return {
                floor: ROOMS[door.room].floor,
                minX: door.center - door.width / 2,
                maxX: door.center + door.width / 2,
                minZ: door.fixed - 0.1,
                maxZ: door.fixed + 0.1
            };
        }
        return {
            floor: ROOMS[door.room].floor,
            minX: door.fixed - 0.1,
            maxX: door.fixed + 0.1,
            minZ: door.center - door.width / 2,
            maxZ: door.center + door.width / 2
        };
    }

    collides(x, z, radius = 0.28, y = 1.65) {
        const floor = getFloorForY(y);
        const radiusSquared = radius * radius;
        const colliders = this.collidersByFloor?.get(floor);
        if (colliders) {
            for (const collider of colliders) {
                const closestX = Math.max(collider.minX, Math.min(x, collider.maxX));
                const closestZ = Math.max(collider.minZ, Math.min(z, collider.maxZ));
                const dx = x - closestX;
                const dz = z - closestZ;
                if (dx * dx + dz * dz < radiusSquared) return true;
            }
        }
        const doorRecords = this.doorCollidersByFloor?.get(floor);
        if (doorRecords) {
            for (const { door, collider } of doorRecords) {
                const state = this.doorStates[door.id];
                // The cellar openings sit above the shaft; they are transitions, not walkable gaps.
                const sealed = door.id === "cellarDoor" || door.id === "cellarPanel";
                if (!sealed && state.unlocked && state.open && Math.abs(this.doorAngles[door.id]) > 1.15) continue;
                const closestX = Math.max(collider.minX, Math.min(x, collider.maxX));
                const closestZ = Math.max(collider.minZ, Math.min(z, collider.maxZ));
                const dx = x - closestX;
                const dz = z - closestZ;
                if (dx * dx + dz * dz < radiusSquared) return true;
            }
        }
        return false;
    }

    resolveMovement(position, deltaX, deltaZ, radius = 0.28) {
        const distance = Math.max(Math.abs(deltaX), Math.abs(deltaZ));
        const steps = Math.max(1, Math.ceil(distance / 0.12));
        const stepX = deltaX / steps;
        const stepZ = deltaZ / steps;
        let collided = false;
        for (let index = 0; index < steps; index += 1) {
            if (!this.collides(position.x + stepX, position.z, radius, position.y)) {
                position.x += stepX;
            } else {
                collided = true;
            }
            if (!this.collides(position.x, position.z + stepZ, radius, position.y)) {
                position.z += stepZ;
            } else {
                collided = true;
            }
        }
        return collided;
    }

    hasLineOfSight(startX, startZ, endX, endZ, startY = 1.65, endY = startY) {
        if (Math.abs(endY - startY) > 2.2) return false;
        const floor = getFloorForY(startY);
        const distance = Math.hypot(endX - startX, endZ - startZ);
        const steps = Math.max(2, Math.ceil(distance / 0.3));
        for (let index = 1; index < steps; index += 1) {
            const amount = index / steps;
            const x = startX + (endX - startX) * amount;
            const z = startZ + (endZ - startZ) * amount;
            const y = startY + (endY - startY) * amount;
            if (this.collides(x, z, 0.04, y)) return false;
        }
        return true;
    }

    restore(save) {
        this.clearDroppedItems();
        this.pickupLayout = save.pickupLayout
            ? normalizePickupLayout(save.pickupLayout, save.layoutSeed)
            : createLegacyPickupLayout();
        this.pickups = PICKUPS.map((pickup) => resolvePickup(pickup, this.pickupLayout));
        this.storageOpen = new Set((Array.isArray(save.openContainers) ? save.openContainers : []).filter((id) => getStorageContainer(id)));
        STORAGE_CONTAINERS.forEach((container) => {
            this.storageProgress.set(container.id, this.storageOpen.has(container.id) ? 1 : 0);
        });
        this.inventory = {
            keys: [...save.inventory.keys],
            clues: [...save.inventory.clues],
            books: [...(save.inventory.books || [])],
            batteries: save.inventory.batteries
        };
        this.puzzles = { ...(save.puzzles || {}) };
        PUZZLES.forEach((puzzle) => { this.puzzles[puzzle.id] = this.puzzles[puzzle.id] === true; });
        this.collected = new Set(save.collectedPickups || []);
        this.objectives = new Set(save.objectives || []);
        this.hiding = save.hiding ? { ...save.hiding } : null;
        (save.droppedItems || []).forEach((item) => this.buildDroppedItem(item.id, item.position));
        DOORS.forEach((door) => {
            const state = this.doorStates[door.id];
            state.unlocked = save.unlockedDoors.includes(door.id) || (!door.required && (!door.puzzle || this.puzzles[door.puzzle]));
            state.open = save.openDoors.includes(door.id) && state.unlocked;
            this.doorAngles[door.id] = state.open ? doorOpenSign(door) * Math.PI / 2 : 0;
        });
        STORAGE_CONTAINERS.forEach((container) => this.syncStoragePickup(container.id));
    }

    serialize() {
        return {
            inventory: {
                keys: [...this.inventory.keys],
                clues: [...this.inventory.clues],
                books: [...this.inventory.books],
                batteries: this.inventory.batteries
            },
            collectedPickups: [...this.collected],
            layoutVersion: this.pickupLayout.layoutVersion,
            layoutSeed: this.pickupLayout.seed,
            pickupLayout: this.pickupLayout,
            openContainers: [...this.storageOpen],
            objectives: [...this.objectives],
            puzzles: { ...this.puzzles },
            hiding: this.hiding ? { ...this.hiding } : null,
            droppedItems: [...this.droppedItems.values()].map((item) => ({ id: item.id, position: [...item.position] })),
            unlockedDoors: DOORS.filter((door) => this.doorStates[door.id].unlocked).map((door) => door.id),
            openDoors: DOORS.filter((door) => this.doorStates[door.id].open).map((door) => door.id)
        };
    }

    setDoorOpen(id, open, notify = true) {
        const state = this.doorStates[id];
        if (!state || !state.unlocked || state.open === open) return false;
        state.open = open;
        if (notify) this.callbacks.onDoorChange(id, open);
        return true;
    }

    unlockDoor(id) {
        const state = this.doorStates[id];
        const door = this.getDoor(id);
        if (!state || !door || state.unlocked) return false;
        if (door.puzzle && !this.puzzles[door.puzzle]) return false;
        if (door.required && !this.inventory.keys.includes(door.required)) return false;
        state.unlocked = true;
        state.open = true;
        this.callbacks.onDoorChange(id, true);
        return true;
    }

    getStoragePickup(containerId) {
        return this.pickups.find((pickup) => pickup.containerId === containerId && !this.collected.has(pickup.id)) || null;
    }

    syncStoragePickup(containerId) {
        const pickup = this.getStoragePickup(containerId);
        if (!pickup) return;
        let visual = this.pickupVisuals.get(pickup.id);
        if (this.isPickupAvailable(pickup)) {
            const roomGroup = this.groups.get(pickup.room);
            if (!visual && roomGroup && this.loadedRooms.has(pickup.room)) {
                visual = this.buildPickupVisual(roomGroup, pickup, roomGroup.userData.materials || {});
            }
            if (visual) visual.visible = true;
        } else if (visual) {
            visual.visible = false;
        }
    }

    setStorageOpen(id, open, notify = true) {
        const container = this.getStorage(id);
        if (!container || (container.puzzle && !this.puzzles[container.puzzle])) return false;
        if (this.storageOpen.has(id) === open) return false;
        if (open) this.storageOpen.add(id);
        else this.storageOpen.delete(id);
        if (!this.storageVisuals.has(id)) this.storageProgress.set(id, open ? 1 : 0);
        this.syncStoragePickup(id);
        if (notify) this.callbacks.onStorageChange(container, open);
        return true;
    }

    interactStorage(id) {
        const container = this.getStorage(id);
        if (!container) return { type: "none", message: "" };
        if (container.puzzle && !this.puzzles[container.puzzle]) {
            return { type: "locked", id, message: "The storage front is held by a hidden mechanism." };
        }
        const open = !this.storageOpen.has(id);
        this.setStorageOpen(id, open);
        const pickup = open ? this.getStoragePickup(id) : null;
        const detail = open ? pickup ? ` ${pickup.title} is inside.` : " Empty." : "";
        return {
            type: "storage",
            id,
            container,
            open,
            message: `${container.name} ${open ? "opened" : "closed"}.${detail}`
        };
    }

    interactDoor(id) {
        const door = this.getDoor(id);
        const state = this.doorStates[id];
        if (!door || !state) return { type: "none", message: "" };
        if (!state.unlocked) {
            if ((DOOR_MIN_DAY[door.id] || 1) > this.currentDay) {
                return { type: "locked", id, message: "The lock refuses to turn yet. This door opens on a later night." };
            }
            if (door.puzzle && !this.puzzles[door.puzzle]) {
                return { type: "locked", id, message: "A brass seal holds the door shut. The observatory mechanism may open it." };
            }
            if (door.required && this.inventory.keys.includes(door.required)) {
                this.unlockDoor(id);
                return { type: "unlocked", id, message: `${door.name} unlocked.` };
            }
            return {
                type: "locked",
                id,
                message: `Locked. You need the ${KEY_NAMES[door.required] || "correct key"}.`
            };
        }
        const open = !state.open;
        this.setDoorOpen(id, open);
        return { type: open ? "opened" : "closed", id, message: `${door.name} ${open ? "opened" : "closed"}.` };
    }

    clearDroppedItems() {
        this.droppedItems.forEach((item) => {
            const visual = this.pickupVisuals.get(item.pickup.id);
            if (visual) {
                this.scene.remove(visual);
                visual.traverse((object) => object.geometry?.dispose());
                this.pickupVisuals.delete(item.pickup.id);
            }
        });
        this.droppedItems.clear();
    }

    buildDroppedItem(id, position) {
        if (this.droppedItems.has(id)) return this.droppedItems.get(id);
        const pickup = {
            id: `dropped-${id}`,
            type: "battery",
            item: "battery",
            position: [position[0], Number.isFinite(position[1]) ? position[1] : 0.18, position[2]],
            title: "Dropped Battery",
            description: "A spare battery dropped on the floor."
        };
        const visual = this.buildPickupVisual(this.scene, pickup, {});
        visual.userData.dropped = true;
        const item = { id, position: [...pickup.position], pickup };
        this.droppedItems.set(id, item);
        return item;
    }

    dropBattery(position, forward) {
        if (this.inventory.batteries <= 0) return null;
        let x = position.x + forward.x * 0.7;
        let z = position.z + forward.z * 0.7;
        if (this.collides(x, z, 0.08, position.y)) {
            x = position.x;
            z = position.z;
        }
        this.inventory.batteries -= 1;
        let id;
        do {
            this.dropCounter += 1;
            id = `drop-${this.dropCounter}`;
        } while (this.droppedItems.has(id));
        const item = this.buildDroppedItem(id, [x, getFloorBaseY(getFloorForY(position.y)) + 0.18, z]);
        this.callbacks.onDrop(item);
        return item;
    }

    isPickupAvailable(pickup) {
        if (this.collected.has(pickup.id)) return false;
        if (pickup.containerPuzzle && !this.puzzles[pickup.containerPuzzle]) return false;
        if (pickup.containerId && !this.storageOpen.has(pickup.containerId)) return false;
        return true;
    }

    getInteraction(position, forward) {
        if (this.hiding) {
            return { type: "leave-hiding", id: this.hiding.spotId, label: "Leave hiding place", distance: 0, score: -1 };
        }
        const candidates = [];
        const floor = getFloorForY(position.y);
        HIDING_SPOTS.forEach((spot) => {
            if (ROOMS[spot.room].floor !== floor) return;
            const dx = spot.position[0] - position.x;
            const dz = spot.position[2] - position.z;
            const distance = Math.hypot(dx, dz);
            if (distance > 2.75) return;
            const dot = distance > 0.01 ? (dx * forward.x + dz * forward.z) / distance : 1;
            if (dot < 0.15) return;
            candidates.push({ type: "hide", id: spot.id, spot, label: `Hide in ${spot.name}`, distance, score: distance - dot * 0.35 });
        });
        this.droppedItems.forEach((item) => {
            if (getFloorForY(item.position[1] + 1.5) !== floor) return;
            const dx = item.position[0] - position.x;
            const dz = item.position[2] - position.z;
            const distance = Math.hypot(dx, dz);
            if (distance > 2.1) return;
            const dot = distance > 0.01 ? (dx * forward.x + dz * forward.z) / distance : 1;
            if (dot < 0.2) return;
            candidates.push({ type: "dropped", id: item.id, item, label: "Pick up Dropped Battery", distance, score: distance - dot * 0.35 });
        });
        DOORS.forEach((door) => {
            if (ROOMS[door.room].floor !== floor) return;
            const x = door.axis === "x" ? door.center : door.fixed;
            const z = door.axis === "x" ? door.fixed : door.center;
            const dx = x - position.x;
            const dz = z - position.z;
            const distance = Math.hypot(dx, dz);
            if (distance > 2.45) return;
            const dot = distance > 0.01 ? (dx * forward.x + dz * forward.z) / distance : 1;
            if (dot < 0.2) return;
            const state = this.doorStates[door.id];
            const label = door.hidden && !state.open
                ? "Inspect loose panel"
                : state.unlocked
                    ? `${state.open ? "Close" : "Open"} ${door.name}`
                    : `Unlock ${door.name}`;
            candidates.push({ type: "door", id: door.id, label, distance, score: distance - dot * 0.35 });
        });
        STORAGE_CONTAINERS.forEach((container) => {
            if (ROOMS[container.room].floor !== floor) return;
            if (container.puzzle && !this.puzzles[container.puzzle]) return;
            const dx = container.position[0] - position.x;
            const dz = container.position[2] - position.z;
            const distance = Math.hypot(dx, dz);
            if (distance > 2.55) return;
            const dot = distance > 0.01 ? (dx * forward.x + dz * forward.z) / distance : 1;
            if (dot < 0.18) return;
            const open = this.storageOpen.has(container.id);
            const containsPickup = open && Boolean(this.getStoragePickup(container.id));
            candidates.push({
                type: "storage",
                id: container.id,
                container,
                label: `${open ? "Close" : "Open"} ${container.name}`,
                distance,
                score: distance - dot * 0.32 + (containsPickup ? 0.75 : 0)
            });
        });
        PUZZLES.forEach((puzzle) => {
            if (this.puzzles[puzzle.id]) return;
            if (ROOMS[puzzle.room].floor !== floor) return;
            const dx = puzzle.position[0] - position.x;
            const dz = puzzle.position[2] - position.z;
            const distance = Math.hypot(dx, dz);
            if (distance > 2.3) return;
            const dot = distance > 0.01 ? (dx * forward.x + dz * forward.z) / distance : 1;
            if (dot < 0.2) return;
            candidates.push({
                type: puzzle.id === "archiveCabinet" ? "cabinet" : "puzzle",
                id: puzzle.id,
                puzzle,
                cabinet: puzzle.id === "archiveCabinet" ? puzzle : undefined,
                label: `Inspect ${puzzle.name}`,
                distance,
                score: distance - dot * 0.35
            });
        });
        STAIRS.forEach((stair) => {
            if (ROOMS[stair.room].floor !== floor) return;
            // The cellar stair stays hidden until the cellar door has been opened for the night.
            if (stair.targetRoom === "cellar" && !this.doorStates.cellarDoor.unlocked) return;
            const dx = stair.position[0] - position.x;
            const dz = stair.position[2] - position.z;
            const distance = Math.hypot(dx, dz);
            if (distance > 2.2) return;
            const dot = distance > 0.01 ? (dx * forward.x + dz * forward.z) / distance : 1;
            if (dot < 0.05) return;
            candidates.push({ type: "stair", id: stair.id, stair, label: stair.label, distance, score: distance - dot * 0.5 - 0.15 });
        });
        this.pickups.forEach((pickup) => {
            if (ROOMS[pickup.room].floor !== floor || !this.isPickupAvailable(pickup)) return;
            const dx = pickup.position[0] - position.x;
            const dz = pickup.position[2] - position.z;
            const distance = Math.hypot(dx, dz);
            if (distance > 2.3) return;
            const dot = distance > 0.01 ? (dx * forward.x + dz * forward.z) / distance : 1;
            if (dot < 0.25) return;
            candidates.push({
                type: "pickup",
                id: pickup.id,
                pickup,
                label: pickup.type === "clue" ? "Read torn note" : pickup.type === "book" ? `Read ${pickup.title}` : `Take ${pickup.title}`,
                distance,
                score: distance - dot * 0.35
            });
        });
        candidates.sort((a, b) => a.score - b.score);
        return candidates[0] || null;
    }

    enterHiding(id) {
        if (this.hiding) return null;
        const spot = HIDING_SPOTS.find((entry) => entry.id === id);
        if (!spot) return null;
        this.hiding = {
            spotId: spot.id,
            position: [...spot.position],
            returnPosition: [...spot.returnPosition],
            yaw: spot.yaw
        };
        this.callbacks.onHidingChange(true, spot);
        return spot;
    }

    leaveHiding() {
        if (!this.hiding) return null;
        const hiding = this.hiding;
        this.hiding = null;
        this.callbacks.onHidingChange(false, hiding);
        return hiding;
    }

    solvePuzzle(id, answer) {
        const puzzle = PUZZLES.find((entry) => entry.id === id);
        if (!puzzle || this.puzzles[id]) return false;
        const correct = puzzle.type === "code"
            ? String(answer) === puzzle.code
            : Array.isArray(answer) && answer.length === puzzle.answer.length && answer.every((value, index) => value === puzzle.answer[index]);
        if (!correct) return false;
        this.puzzles[id] = true;
        STORAGE_CONTAINERS.filter((container) => container.puzzle === id).forEach((container) => {
            this.setStorageOpen(container.id, true);
        });
        DOORS.filter((door) => door.puzzle === id).forEach((door) => {
            this.doorStates[door.id].unlocked = true;
            this.callbacks.onDoorChange?.(door.id, true);
        });
        this.callbacks.onPuzzleSolved?.(puzzle);
        return true;
    }

    solveCabinet(id, code) {
        return this.solvePuzzle(id, code);
    }

    interact(interaction) {
        if (!interaction) return null;
        if (interaction.type === "dropped") {
            if (this.inventory.batteries >= 9) return { type: "full", message: "You cannot carry any more batteries." };
            const item = this.droppedItems.get(interaction.id);
            if (!item) return null;
            this.droppedItems.delete(interaction.id);
            const visual = this.pickupVisuals.get(item.pickup.id);
            if (visual) {
                this.scene.remove(visual);
                visual.traverse((object) => object.geometry?.dispose());
                this.pickupVisuals.delete(item.pickup.id);
            }
            this.inventory.batteries += 1;
            this.callbacks.onPickup(item.pickup);
            return { type: "pickup", pickup: item.pickup, message: "Dropped Battery acquired." };
        }
        if (interaction.type === "door") return this.interactDoor(interaction.id);
        if (interaction.type === "storage") return this.interactStorage(interaction.id);
        if (interaction.type === "cabinet") return { type: "puzzle", id: interaction.id, cabinet: interaction.cabinet, puzzle: interaction.puzzle, message: "A three-digit combination lock." };
        if (interaction.type === "puzzle") return { type: "puzzle", id: interaction.id, puzzle: interaction.puzzle, message: interaction.puzzle.prompt };
        if (interaction.type === "stair") return { type: "stair", id: interaction.id, stair: interaction.stair, message: interaction.stair.label };
        const pickup = interaction.pickup;
        if (!pickup || !this.isPickupAvailable(pickup)) return null;
        if (pickup.type === "battery" && this.inventory.batteries >= 9) {
            return { type: "full", pickup, message: "You cannot carry any more batteries." };
        }
        this.collected.add(pickup.id);
        if (pickup.type === "key") this.inventory.keys.push(pickup.item);
        if (pickup.type === "clue") this.inventory.clues.push(pickup.item);
        if (pickup.type === "book") this.inventory.books.push(pickup.item);
        if (pickup.type === "battery") this.inventory.batteries += 1;
        const visual = this.pickupVisuals.get(pickup.id);
        if (visual) visual.visible = false;
        this.callbacks.onPickup(pickup);
        return { type: "pickup", pickup, message: `${pickup.title} acquired.` };
    }

    async ensureRoom(id, options = {}) {
        if (this.disposed) return null;
        if (this.loadedRooms.has(id)) return this.groups.get(id);
        if (this.loadingRooms.has(id)) return this.loadingRooms.get(id);
        if (!options.quiet) this.callbacks.onAreaLoading(ROOMS[id].name);
        const generation = (this.roomGenerations.get(id) || 0) + 1;
        this.roomGenerations.set(id, generation);
        const promise = this.buildRoom(id, generation);
        this.loadingRooms.set(id, promise);
        try {
            return await promise;
        } finally {
            if (this.loadingRooms.get(id) === promise) this.loadingRooms.delete(id);
        }
    }

    async buildRoom(id, generation = this.roomGenerations.get(id) || 0) {
        const room = ROOMS[id];
        const materialKeys = room.outdoor
            ? ["ground", "wood", "darkWood", "glass", "leaf", "wall", "bone", "red", "metal"]
            : ["floor", "wall", "ceiling", "wood", "darkWood", "metal", "black", "bone", "red"];
        if (!room.outdoor && ["gallery", "suite", "bathroom"].includes(room.style)) materialKeys.push("marble");
        if (!room.outdoor && ["foyer", "study", "living", "bedroom", "cellar", "kitchen", "archive", "guestRoom", "garage"].includes(id)) materialKeys.push("glass");
        if (!room.outdoor && ["foyer", "study", "living", "bedroom", "cellar", "kitchen", "archive", "guestRoom"].includes(id)) materialKeys.push("fabric");
        if (!room.outdoor && ["study", "bedroom", "cellar", "kitchen", "archive", "guestRoom", "storage", "upperNursery", "upperSuite", "linenRoom", "observatory"].includes(id)) materialKeys.push("paper");
        const materials = {};
        for (const key of materialKeys) {
            const cached = this.assetLoader.materials?.has(key) === true;
            materials[key] = await this.assetLoader.getMaterial(key);
            if (this.disposed || generation !== (this.roomGenerations.get(id) || 0)) return null;
            if (!cached) await yieldFrame();
        }
        const group = new THREE.Group();
        group.name = `room-${id}`;
        group.position.y = room.baseY;
        group.userData.materials = materials;
        group.userData.disposableMaterials = [];

        const discard = () => {
            group.traverse((object) => object.geometry?.dispose());
            group.userData.disposableMaterials?.forEach((material) => material.dispose());
        };
        const stale = () => this.disposed || generation !== (this.roomGenerations.get(id) || 0);

        try {
            if (room.outdoor) {
                buildOutdoorArea(group, room, materials, this.rainMaterial);
                this.registerOutdoorColliders(group.userData.colliders || []);
                this.buildLight(group, room, materials, id);
            } else {
                this.buildFloorAndCeiling(group, room, materials);
                WALLS.filter((wall) => wall.room === id).forEach((wall) => this.buildWall(group, wall, materials));
                await yieldFrame();
                if (stale()) {
                    discard();
                    return null;
                }
                DOORS.filter((door) => door.room === id).forEach((door) => this.buildDoor(group, door, materials));
                this.buildWindows(group, room, materials);
                await yieldFrame();
                if (stale()) {
                    discard();
                    return null;
                }
                const furniture = FURNITURE.filter((item) => item.room === id);
                for (let index = 0; index < furniture.length; index += 2) {
                    this.buildFurniture(group, id, materials, furniture.slice(index, index + 2));
                    await yieldFrame();
                    if (stale()) {
                        discard();
                        return null;
                    }
                }
                this.buildStorageVisuals(group, id, materials);
                this.buildStaircases(group, id, materials);
                await yieldFrame();
                if (stale()) {
                    discard();
                    return null;
                }
                this.buildRoomDecor(group, id, materials);
                this.buildPickups(group, id, materials);
                this.buildCobwebs(group, room);
                this.buildDust(group, room, id);
                this.buildLight(group, room, materials, id);
            }
        } catch (error) {
            group.traverse((object) => object.geometry?.dispose());
            group.userData.disposableMaterials?.forEach((material) => material.dispose());
            this.clearRoomReferences(id);
            throw error;
        }

        if (this.disposed || generation !== (this.roomGenerations.get(id) || 0)) {
            group.traverse((object) => object.geometry?.dispose());
            group.userData.disposableMaterials?.forEach((material) => material.dispose());
            this.clearRoomReferences(id);
            return null;
        }

        this.groups.set(id, group);
        this.loadedRooms.add(id);
        this.scene.add(group);
        return group;
    }

    addBox(group, material, x, y, z, w, h, d, shadows = true) {
        const geometry = scaleBoxUVs(new THREE.BoxGeometry(w, h, d), w, h, d);
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(x, y, z);
        mesh.castShadow = shadows;
        mesh.receiveShadow = true;
        group.add(mesh);
        return mesh;
    }

    buildFloorAndCeiling(group, room, materials) {
        const floorGeometry = createFloorGeometry(room, stairHolesFor(room, "floor"));
        const floor = new THREE.Mesh(floorGeometry, materials.marble || materials.floor);
        floor.rotation.x = -Math.PI / 2;
        floor.position.set(0, 0, 0);
        floor.receiveShadow = true;
        group.add(floor);

        const ceilingGeometry = createFloorGeometry(room, stairHolesFor(room, "ceiling"), true);
        const ceiling = new THREE.Mesh(ceilingGeometry, materials.ceiling);
        ceiling.rotation.x = Math.PI / 2;
        ceiling.position.set(0, WALL_HEIGHT, 0);
        ceiling.receiveShadow = true;
        group.add(ceiling);
    }

    buildWall(group, wall, materials) {
        wallSegments(wall).forEach(([start, end]) => {
            const length = end - start;
            const center = (start + end) / 2;
            if (wall.axis === "x") {
                this.addBox(group, materials.wall, center, WALL_HEIGHT / 2, wall.fixed, length, WALL_HEIGHT, WALL_THICKNESS);
                this.addBox(group, materials.darkWood, center, 0.12, wall.fixed + (wall.fixed < 0 ? 0.15 : -0.15), length, 0.24, 0.08, false);
            } else {
                this.addBox(group, materials.wall, wall.fixed, WALL_HEIGHT / 2, center, WALL_THICKNESS, WALL_HEIGHT, length);
                this.addBox(group, materials.darkWood, wall.fixed + (wall.fixed < 0 ? 0.15 : -0.15), 0.12, center, 0.08, 0.24, length, false);
            }
        });
    }

    buildDoor(group, door, materials) {
        const frameWidth = door.width + 0.28;
        if (door.axis === "x") {
            this.addBox(group, materials.darkWood, door.center - frameWidth / 2, 1.65, door.fixed, 0.16, 3.3, 0.36);
            this.addBox(group, materials.darkWood, door.center + frameWidth / 2, 1.65, door.fixed, 0.16, 3.3, 0.36);
            this.addBox(group, materials.darkWood, door.center, 3.22, door.fixed, frameWidth, 0.18, 0.36);
        } else {
            this.addBox(group, materials.darkWood, door.fixed, 1.65, door.center - frameWidth / 2, 0.36, 3.3, 0.16);
            this.addBox(group, materials.darkWood, door.fixed, 1.65, door.center + frameWidth / 2, 0.36, 3.3, 0.16);
            this.addBox(group, materials.darkWood, door.fixed, 3.22, door.center, 0.36, 0.18, frameWidth);
        }

        const pivot = new THREE.Group();
        if (door.axis === "x") {
            pivot.position.set(door.center - door.width / 2, 0, door.fixed);
            this.addBox(pivot, materials.darkWood, door.width / 2, 1.48, 0, door.width - 0.08, 2.96, 0.12);
            this.addBox(pivot, materials.wood, door.width / 2, 0.55, 0.075, door.width - 0.35, 0.12, 0.05, false);
            this.addBox(pivot, materials.wood, door.width / 2, 2.35, 0.075, door.width - 0.35, 0.12, 0.05, false);
            this.addBox(pivot, materials.metal, door.width - 0.28, 1.35, 0.12, 0.12, 0.12, 0.12, false);
        } else {
            pivot.position.set(door.fixed, 0, door.center - door.width / 2);
            this.addBox(pivot, materials.darkWood, 0, 1.48, door.width / 2, 0.12, 2.96, door.width - 0.08);
            this.addBox(pivot, materials.wood, 0.075, 0.55, door.width / 2, 0.05, 0.12, door.width - 0.35, false);
            this.addBox(pivot, materials.wood, 0.075, 2.35, door.width / 2, 0.05, 0.12, door.width - 0.35, false);
            this.addBox(pivot, materials.metal, 0.12, 1.35, door.width - 0.28, 0.12, 0.12, 0.12, false);
        }
        if (door.id === "exitDoor" || door.id === "cellarDoor") {
            const brace = this.addBox(pivot, materials.wood, door.width / 2, 1.5, 0.1, door.width * 0.75, 0.13, 0.07, false);
            brace.rotation.z = door.axis === "x" ? 0.55 : 0;
            if (door.axis === "z") brace.rotation.x = 0.55;
        }
        pivot.rotation.y = this.doorAngles[door.id];
        group.add(pivot);
        this.doorVisuals.set(door.id, pivot);
    }

    buildWindows(group, room, materials) {
        const windows = {
            foyer: [{ axis: "z", fixed: -4, center: 6.2 }],
            study: [{ axis: "z", fixed: -14, center: -1.8 }],
            living: [{ axis: "z", fixed: 14, center: 2.2 }],
            bedroom: [{ axis: "z", fixed: 14, center: -8 }],
            cellar: [{ axis: "z", fixed: -14, center: -10, high: true }],
            kitchen: [{ axis: "z", fixed: 26, center: 2 }],
            archive: [{ axis: "z", fixed: 12, center: -19 }],
            guestRoom: [{ axis: "z", fixed: -12, center: -19 }],
            garage: [{ axis: "z", fixed: 8, center: -28 }],
            upperNursery: [{ axis: "z", fixed: -14, center: -2 }],
            upperSuite: [{ axis: "z", fixed: 14, center: -8 }],
            upperBathroom: [{ axis: "z", fixed: 14, center: 2 }],
            portraitGallery: [{ axis: "z", fixed: 12, center: -19 }],
            observatory: [{ axis: "z", fixed: -14, center: -9, high: true }],
            atticBedroom: [{ axis: "z", fixed: 14, center: -8 }],
            thirdBathroom: [{ axis: "z", fixed: 26, center: 3 }]
        }[room.id] || [];
        if (materials.glass) materials.glass.side = THREE.DoubleSide;
        const effects = [];
        group.userData.windowEffects = effects;
        group.userData.disposableMaterials ||= [];
        windows.forEach((window) => {
            const width = 1.65;
            const height = window.high ? 0.8 : 1.5;
            const y = window.high ? 2.85 : 1.95;
            const inward = window.fixed < 0 ? 1 : -1;
            const innerX = window.fixed + inward * 0.15;
            const glassMaterial = materials.glass
                ? materials.glass.clone()
                : new THREE.MeshStandardMaterial({
                    color: 0x718493,
                    roughness: 0.32,
                    metalness: 0.08,
                    transparent: true,
                    opacity: 0.48,
                    emissive: 0x101a24,
                    emissiveIntensity: 0.35
                });
            group.userData.disposableMaterials.push(glassMaterial);
            const glass = new THREE.Mesh(new THREE.PlaneGeometry(width, height), glassMaterial);
            glass.rotation.y = window.fixed < 0 ? Math.PI / 2 : -Math.PI / 2;
            glass.position.set(innerX, y, window.center);
            group.add(glass);
            this.addBox(group, materials.darkWood, innerX, y - height / 2, window.center, 0.16, 0.12, width + 0.2, false);
            this.addBox(group, materials.darkWood, innerX, y + height / 2, window.center, 0.16, 0.12, width + 0.2, false);
            this.addBox(group, materials.darkWood, innerX, y, window.center - width / 2, 0.16, height, 0.12, false);
            this.addBox(group, materials.darkWood, innerX, y, window.center + width / 2, 0.16, height, 0.12, false);
            this.addBox(group, materials.darkWood, innerX, y, window.center, 0.18, height, 0.07, false);
            this.addBox(group, materials.darkWood, innerX, y, window.center, 0.18, 0.07, width, false);
            if (room.id !== "cellar") {
                const board = this.addBox(group, materials.wood, innerX - inward * 0.03, y - 0.25, window.center + 0.25, 0.09, 0.16, width * 0.85, false);
                board.rotation.x = 0.18;
                const leak = new THREE.Mesh(new THREE.CircleGeometry(0.55 + width * 0.15, 18), materials.glass || glassMaterial);
                leak.rotation.x = -Math.PI / 2;
                leak.scale.y = 0.45;
                leak.position.set(innerX + inward * 0.9, 0.035, window.center);
                group.add(leak);
            }

            const dropCount = 18;
            const positions = new Float32Array(dropCount * 6);
            const speeds = new Float32Array(dropCount);
            const random = seededRandom(room.minX * 41 + window.center * 17);
            for (let index = 0; index < dropCount; index += 1) {
                const dropX = innerX + inward * 0.035;
                const dropY = y - height / 2 + random() * height;
                const dropZ = window.center - width / 2 + random() * width;
                positions.set([dropX, dropY, dropZ, dropX, dropY + 0.12 + random() * 0.12, dropZ], index * 6);
                speeds[index] = 0.35 + random() * 0.8;
            }
            const rainGeometry = new THREE.BufferGeometry();
            rainGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
            const windowRain = new THREE.LineSegments(rainGeometry, this.rainMaterial);
            windowRain.frustumCulled = false;
            group.add(windowRain);
            const flash = new THREE.PointLight(0xbcd7ff, 0, 8, 2);
            flash.position.set(innerX + inward * 0.75, y, window.center);
            group.add(flash);
            effects.push({
                glass,
                flash,
                rain: windowRain,
                speeds,
                inward,
                width,
                minY: y - height / 2,
                maxY: y + height / 2,
                minZ: window.center - width / 2,
                maxZ: window.center + width / 2
            });
        });
    }

    buildFurniture(group, roomId, materials, items = null) {
        const storageFurnitureIds = new Set(STORAGE_CONTAINERS
            .filter((container) => container.room === roomId)
            .map((container) => getStorageFurnitureId(container.id)));
        (items || FURNITURE.filter((item) => item.room === roomId)).forEach((item) => {
            if (storageFurnitureIds.has(item.id)) {
                this.buildStorageShell(group, item, materials);
                return;
            }
            const top = item.h;
            if (item.id === "foyer-console") {
                this.addBox(group, materials.darkWood, item.x, 0.55, item.z, item.w, 0.82, item.d);
                this.addBox(group, materials.wood, item.x, 1, item.z, item.w + 0.12, 0.1, item.d + 0.12);
                [-0.9, 0.9].forEach((offset) => this.addBox(group, materials.darkWood, item.x + offset, 0.2, item.z, 0.12, 0.4, 0.12));
            } else if (item.id === "hall-bench") {
                this.addBox(group, materials.darkWood, item.x, 0.42, item.z, item.w, 0.18, item.d);
                this.addBox(group, materials.wood, item.x, 0.82, item.z, item.w, 0.65, 0.12);
                [-0.85, 0.85].forEach((offset) => this.addBox(group, materials.darkWood, item.x, 0.2, item.z + offset, 0.12, 0.4, 0.12));
            } else if (item.id === "study-desk") {
                this.addBox(group, materials.wood, item.x, top - 0.06, item.z, item.w, 0.12, item.d);
                [-1.35, 1.35].forEach((offset) => this.addBox(group, materials.darkWood, item.x + offset, 0.4, item.z, 0.16, 0.8, 1.1));
                this.addBox(group, materials.darkWood, item.x + 0.95, 0.52, item.z + 0.25, 0.7, 0.55, 0.75);
            } else if (item.id.includes("bookshelf") || item.id.endsWith("shelf")) {
                this.addBox(group, materials.darkWood, item.x, item.h / 2, item.z, item.w, item.h, item.d);
                for (let shelf = 0; shelf < 4; shelf += 1) {
                    this.addBox(group, materials.wood, item.x + (item.x < 0 ? 0.38 : -0.38), 0.35 + shelf * 0.58, item.z, 0.12, 0.08, item.d * 0.9, false);
                    for (let book = 0; book < 6; book += 1) {
                        const bookMaterial = book % 3 === 0 ? materials.red : book % 3 === 1 ? materials.fabric : materials.bone;
                        this.addBox(group, bookMaterial, item.x + (item.x < 0 ? 0.34 : -0.34), 0.52 + shelf * 0.58, item.z - item.d * 0.34 + book * item.d * 0.13, 0.28, 0.32 + (book % 2) * 0.08, 0.12, false);
                    }
                }
            } else if (item.id === "living-sofa") {
                this.addBox(group, materials.fabric, item.x, 0.38, item.z, item.w, 0.55, item.d);
                this.addBox(group, materials.fabric, item.x, 0.9, item.z + 0.38, item.w, 0.75, 0.28);
                [-1.55, 1.55].forEach((offset) => this.addBox(group, materials.fabric, item.x + offset, 0.68, item.z, 0.3, 0.65, item.d));
                [-0.75, 0.75].forEach((offset) => this.addBox(group, materials.fabric, item.x + offset, 0.72, item.z - 0.05, 1.25, 0.18, 0.8));
            } else if (item.id === "living-table") {
                this.addBox(group, materials.wood, item.x, top - 0.05, item.z, item.w, 0.1, item.d);
                [-0.8, 0.8].forEach((xOffset) => [-0.4, 0.4].forEach((zOffset) => {
                    this.addBox(group, materials.darkWood, item.x + xOffset, 0.25, item.z + zOffset, 0.1, 0.5, 0.1);
                }));
            } else if (item.id === "living-fireplace") {
                this.addBox(group, materials.darkWood, item.x, 1.05, item.z, item.w, 2.1, item.d);
                this.addBox(group, materials.black, item.x + (item.x > 0 ? -0.4 : 0.4), 0.55, item.z, 0.06, 1.05, 1.25, false);
                this.addBox(group, materials.wood, item.x, 2.18, item.z, item.w + 0.25, 0.16, item.d + 0.2);
            } else if (item.id === "bedroom-bed" || item.kind === "bed") {
                this.addBox(group, materials.darkWood, item.x, 0.35, item.z, item.w, 0.5, item.d);
                this.addBox(group, materials.fabric, item.x, 0.68, item.z, item.w - 0.15, 0.28, item.d - 0.15);
                this.addBox(group, materials.red, item.x, 0.86, item.z + 0.7, item.w - 0.2, 0.1, item.d * 0.55);
                this.addBox(group, materials.bone, item.x, 0.88, item.z - 1.35, item.w * 0.65, 0.18, 0.65);
                this.addBox(group, materials.darkWood, item.x, 1.05, item.z - item.d / 2, item.w, 1.3, 0.14);
            } else if (item.id === "bedroom-wardrobe" || item.kind === "wardrobe") {
                this.addBox(group, materials.darkWood, item.x, item.h / 2, item.z, item.w, item.h, item.d);
                this.addBox(group, materials.wood, item.x + (item.x > 0 ? -0.42 : 0.42), 1.2, item.z - 0.52, 0.05, 2.1, 0.95);
                this.addBox(group, materials.wood, item.x + (item.x > 0 ? -0.42 : 0.42), 1.2, item.z + 0.52, 0.05, 2.1, 0.95);
            } else if (item.id === "bedroom-nightstand") {
                this.addBox(group, materials.darkWood, item.x, 0.36, item.z, item.w, 0.72, item.d);
                this.addBox(group, materials.wood, item.x, 0.76, item.z, item.w + 0.08, 0.08, item.d + 0.08);
            } else if (item.id.startsWith("cellar-crate") || item.id === "storage-crate") {
                this.addBox(group, materials.wood, item.x, item.h / 2, item.z, item.w, item.h, item.d);
                this.addBox(group, materials.darkWood, item.x, item.h * 0.65, item.z + item.d / 2 + 0.02, item.w, 0.12, 0.05, false);
                this.addBox(group, materials.darkWood, item.x, item.h * 0.35, item.z + item.d / 2 + 0.02, item.w, 0.12, 0.05, false);
            } else if (item.id === "kitchen-counter") {
                this.addBox(group, materials.darkWood, item.x, item.h / 2, item.z, item.w, item.h, item.d);
                this.addBox(group, materials.metal, item.x, item.h + 0.04, item.z, item.w + 0.08, 0.08, item.d + 0.08);
                for (let door = 0; door < 5; door += 1) {
                    this.addBox(group, materials.wood, item.x - 0.58, 0.5, item.z - 3.6 + door * 1.8, 0.05, 0.75, 1.55, false);
                }
                this.addBox(group, materials.black, item.x - 0.2, 1.02, item.z - 1.5, 0.65, 0.04, 1.1, false);
            } else if (item.id === "kitchen-island" || item.id === "kitchen-dining-table") {
                this.addBox(group, materials.wood, item.x, top - 0.06, item.z, item.w, 0.12, item.d);
                [-item.w * 0.38, item.w * 0.38].forEach((xOffset) => [-item.d * 0.32, item.d * 0.32].forEach((zOffset) => {
                    this.addBox(group, materials.darkWood, item.x + xOffset, top / 2, item.z + zOffset, 0.14, top, 0.14);
                }));
            } else if (item.id === "archive-cabinet") {
                this.addBox(group, materials.darkWood, item.x, item.h / 2, item.z, item.w, item.h, item.d);
                this.addBox(group, materials.wood, item.x, item.h / 2, item.z - item.d / 2 - 0.03, item.w - 0.12, item.h - 0.12, 0.05, false);
                this.addBox(group, materials.metal, item.x + 0.42, 1.05, item.z - item.d / 2 - 0.08, 0.32, 0.24, 0.05, false);
                this.addBox(group, materials.black, item.x + 0.42, 1.08, item.z - item.d / 2 - 0.12, 0.2, 0.1, 0.02, false);
            } else if (item.id === "guest-bed") {
                this.addBox(group, materials.darkWood, item.x, 0.35, item.z, item.w, 0.5, item.d);
                this.addBox(group, materials.fabric, item.x, 0.68, item.z, item.w - 0.15, 0.28, item.d - 0.15);
                this.addBox(group, materials.bone, item.x, 0.87, item.z - 1.1, item.w * 0.62, 0.18, 0.65);
                this.addBox(group, materials.darkWood, item.x, 1.05, item.z - item.d / 2, item.w, 1.3, 0.14);
            } else if (item.id === "guest-wardrobe") {
                this.addBox(group, materials.darkWood, item.x, item.h / 2, item.z, item.w, item.h, item.d);
                this.addBox(group, materials.wood, item.x + 0.42, 1.2, item.z, 0.05, 2.1, item.d - 0.15);
                this.addBox(group, materials.metal, item.x + 0.46, 1.2, item.z - 0.18, 0.06, 0.18, 0.05, false);
            } else if (item.id === "storage-locker") {
                this.addBox(group, materials.metal, item.x, item.h / 2, item.z, item.w, item.h, item.d);
                for (let vent = 0; vent < 4; vent += 1) this.addBox(group, materials.black, item.x + 0.42, 1.8 - vent * 0.12, item.z, 0.02, 0.035, 0.7, false);
            } else if (item.id === "garage-workbench") {
                this.addBox(group, materials.wood, item.x, top, item.z, item.w, 0.16, item.d);
                [-1.7, 1.7].forEach((offset) => this.addBox(group, materials.darkWood, item.x, top / 2, item.z + offset, 0.7, top, 0.7));
                this.addBox(group, materials.metal, item.x + 0.25, top + 0.12, item.z, 0.45, 0.18, 0.8, false);
            } else if (item.id === "garage-car") {
                this.addBox(group, materials.metal, item.x, 0.72, item.z, item.w, 0.65, item.d);
                this.addBox(group, materials.black, item.x, 1.2, item.z + 0.25, item.w - 0.35, 0.55, item.d * 0.48);
                this.addBox(group, materials.glass, item.x, 1.28, item.z - 0.65, item.w - 0.5, 0.38, 0.08, false);
                [-1.55, 1.55].forEach((xOffset) => [-2.1, 2.1].forEach((zOffset) => {
                    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.22, 12), materials.black);
                    wheel.rotation.z = Math.PI / 2;
                    wheel.position.set(item.x + xOffset, 0.42, item.z + zOffset);
                    wheel.castShadow = true;
                    group.add(wheel);
                }));
            } else if (item.kind === "tub") {
                this.addBox(group, materials.marble || materials.bone, item.x, 0.42, item.z, item.w, 0.75, item.d);
                this.addBox(group, materials.black, item.x, 0.81, item.z, item.w - 0.35, 0.04, item.d - 0.35, false);
                this.addBox(group, materials.metal, item.x, 0.95, item.z - item.d / 2, 0.08, 0.55, 0.08, false);
            } else {
                this.addBox(group, materials.darkWood, item.x, item.h / 2, item.z, item.w, item.h, item.d);
            }
        });
    }

    buildStorageShell(group, item, materials) {
        const containers = STORAGE_CONTAINERS.filter((container) => getStorageFurnitureId(container.id) === item.id);
        const reference = containers[0];
        const thickness = 0.1;
        const bottom = item.id.includes("console") ? 0.22 : 0.08;
        const height = item.h - bottom;
        const centerY = bottom + height / 2;
        if (reference.motion === "lift") {
            this.addBox(group, materials.darkWood, item.x, 0.08, item.z, item.w, 0.16, item.d);
            this.addBox(group, materials.wood, item.x - item.w / 2 + thickness / 2, item.h / 2, item.z, thickness, item.h, item.d);
            this.addBox(group, materials.wood, item.x + item.w / 2 - thickness / 2, item.h / 2, item.z, thickness, item.h, item.d);
            this.addBox(group, materials.wood, item.x, item.h / 2, item.z - item.d / 2 + thickness / 2, item.w, item.h, thickness);
            this.addBox(group, materials.wood, item.x, item.h / 2, item.z + item.d / 2 - thickness / 2, item.w, item.h, thickness);
            this.addBox(group, materials.black, item.x, 0.17, item.z, item.w - 0.22, 0.02, item.d - 0.22, false);
            return;
        }
        const dx = reference.position[0] - item.x;
        const dz = reference.position[2] - item.z;
        const axis = Math.abs(dx) - item.w / 2 > Math.abs(dz) - item.d / 2 ? "x" : "z";
        const outward = Math.sign(axis === "x" ? dx : dz) || 1;
        const topMaterial = /desk|nightstand|vanity|table|island/i.test(item.id) ? materials.wood : materials.darkWood;
        if (axis === "z") {
            this.addBox(group, materials.darkWood, item.x - item.w / 2 + thickness / 2, centerY, item.z, thickness, height, item.d);
            this.addBox(group, materials.darkWood, item.x + item.w / 2 - thickness / 2, centerY, item.z, thickness, height, item.d);
            this.addBox(group, materials.darkWood, item.x, centerY, item.z - outward * (item.d / 2 - thickness / 2), item.w, height, thickness);
            this.addBox(group, materials.darkWood, item.x, bottom + 0.05, item.z, item.w, 0.1, item.d);
            this.addBox(group, topMaterial, item.x, item.h - 0.06, item.z, item.w, 0.12, item.d);
            this.addBox(group, materials.black, item.x, centerY, item.z - outward * (item.d / 2 - thickness - 0.01), item.w - 0.2, height - 0.16, 0.02, false);
        } else {
            this.addBox(group, materials.darkWood, item.x, centerY, item.z - item.d / 2 + thickness / 2, item.w, height, thickness);
            this.addBox(group, materials.darkWood, item.x, centerY, item.z + item.d / 2 - thickness / 2, item.w, height, thickness);
            this.addBox(group, materials.darkWood, item.x - outward * (item.w / 2 - thickness / 2), centerY, item.z, thickness, height, item.d);
            this.addBox(group, materials.darkWood, item.x, bottom + 0.05, item.z, item.w, 0.1, item.d);
            this.addBox(group, topMaterial, item.x, item.h - 0.06, item.z, item.w, 0.12, item.d);
            this.addBox(group, materials.black, item.x - outward * (item.w / 2 - thickness - 0.01), centerY, item.z, 0.02, height - 0.16, item.d - 0.2, false);
        }
        if (item.id.includes("console")) {
            [-1, 1].forEach((sideX) => [-1, 1].forEach((sideZ) => {
                this.addBox(group, materials.darkWood, item.x + sideX * (item.w / 2 - 0.16), 0.11, item.z + sideZ * (item.d / 2 - 0.13), 0.12, 0.22, 0.12);
            }));
        }
        if (/bookshelf|shelf/i.test(item.id)) {
            const shelfCount = Math.max(2, Math.floor((item.h - bottom - 0.2) / 0.55));
            for (let shelf = 0; shelf < shelfCount; shelf += 1) {
                const y = bottom + 0.28 + shelf * 0.55;
                if (axis === "z") {
                    this.addBox(group, materials.wood, item.x, y, item.z, item.w - 0.2, 0.07, item.d - 0.16, false);
                    for (let book = 0; book < 7; book += 1) {
                        const bookMaterial = book % 3 === 0 ? materials.red : book % 3 === 1 ? materials.fabric || materials.red : materials.bone;
                        this.addBox(group, bookMaterial, item.x - item.w * 0.34 + book * item.w * 0.112, y + 0.2, item.z + outward * 0.05, 0.12, 0.3 + (book % 2) * 0.07, 0.24, false);
                    }
                } else {
                    this.addBox(group, materials.wood, item.x, y, item.z, item.w - 0.16, 0.07, item.d - 0.2, false);
                    for (let book = 0; book < 7; book += 1) {
                        const bookMaterial = book % 3 === 0 ? materials.red : book % 3 === 1 ? materials.fabric || materials.red : materials.bone;
                        this.addBox(group, bookMaterial, item.x + outward * 0.05, y + 0.2, item.z - item.d * 0.34 + book * item.d * 0.112, 0.24, 0.3 + (book % 2) * 0.07, 0.12, false);
                    }
                }
            }
        } else if (/cabinet|wardrobe|locker/i.test(item.id) && item.h > 1.2) {
            if (axis === "z") this.addBox(group, materials.wood, item.x, item.h * 0.52, item.z, item.w - 0.22, 0.07, item.d - 0.18, false);
            else this.addBox(group, materials.wood, item.x, item.h * 0.52, item.z, item.w - 0.18, 0.07, item.d - 0.22, false);
        }
        if (item.id === "kitchen-counter") {
            this.addBox(group, materials.metal, item.x, item.h + 0.04, item.z, item.w + 0.08, 0.08, item.d + 0.08);
        }
    }

    buildStorageVisuals(group, roomId, materials) {
        STORAGE_CONTAINERS.filter((container) => container.room === roomId).forEach((container) => {
            const [width, height, depth] = container.size;
            const pivot = new THREE.Group();
            pivot.name = `storage-${container.id}`;
            const sidePanel = width <= 0.12;
            let panelX = 0;
            let panelZ = 0;
            if (container.motion === "swing") {
                const hinge = container.hinge || -1;
                if (sidePanel) {
                    pivot.position.set(container.position[0], container.position[1], container.position[2] - hinge * depth / 2);
                    panelZ = hinge * depth / 2;
                } else {
                    pivot.position.set(container.position[0] - hinge * width / 2, container.position[1], container.position[2]);
                    panelX = hinge * width / 2;
                }
            } else {
                pivot.position.set(...container.position);
            }
            const panelMaterial = container.type === "locker" || container.sound === "metal"
                ? materials.metal
                : container.type === "drawer" ? materials.wood : materials.darkWood;
            this.addBox(pivot, panelMaterial, panelX, 0, panelZ, width, height, depth);
            if (container.motion === "lift") {
                this.addBox(pivot, materials.metal, panelX, height / 2 + 0.035, panelZ, Math.min(0.36, width * 0.3), 0.07, 0.08, false);
                [-1, 1].forEach((side) => {
                    this.addBox(pivot, materials.darkWood, panelX + side * width * 0.32, -height / 2 - 0.025, panelZ, 0.09, 0.05, depth * 0.82, false);
                });
            } else {
                const item = FURNITURE.find((entry) => entry.id === getStorageFurnitureId(container.id));
                const outward = sidePanel
                    ? Math.sign(container.position[0] - item.x) || 1
                    : Math.sign(container.position[2] - item.z) || 1;
            const insetMaterial = panelMaterial === materials.darkWood ? materials.wood : materials.darkWood;
                if (sidePanel) {
                    this.addBox(pivot, insetMaterial, panelX + outward * 0.045, 0, panelZ, 0.025, height * 0.72, depth * 0.72, false);
                    this.addBox(pivot, materials.metal, panelX + outward * 0.09, 0, panelZ + depth * 0.3, 0.07, 0.05, 0.16, false);
                } else {
                    this.addBox(pivot, insetMaterial, panelX, 0, panelZ + outward * 0.045, width * 0.72, height * 0.72, 0.025, false);
                    this.addBox(pivot, materials.metal, panelX + width * 0.3, 0, panelZ + outward * 0.09, 0.16, 0.05, 0.07, false);
                }
            }
            const angle = -(container.hinge || -1) * 1.35;
            pivot.rotation.y = angle * (this.storageOpen.has(container.id) ? 1 : 0);
            group.add(pivot);
            this.storageVisuals.set(container.id, {
                pivot,
                container,
                basePosition: pivot.position.clone(),
                travel: new THREE.Vector3(...(container.travel || [0, 0, 0])),
                angle
            });
            if (!this.storageProgress.has(container.id)) this.storageProgress.set(container.id, this.storageOpen.has(container.id) ? 1 : 0);
        });
        this.updateStorageVisuals(1);
    }

    updateStorageVisuals(dt) {
        this.storageVisuals.forEach((visual, id) => {
            const target = this.storageOpen.has(id) ? 1 : 0;
            let progress = this.storageProgress.get(id) ?? target;
            progress += (target - progress) * Math.min(1, dt * 6.5);
            if (Math.abs(target - progress) < 0.001) progress = target;
            this.storageProgress.set(id, progress);
            if (visual.container.motion === "swing") {
                visual.pivot.rotation.y = visual.angle * progress;
            } else {
                visual.pivot.position.copy(visual.basePosition).addScaledVector(visual.travel, progress);
            }
        });
    }

    buildStaircases(group, roomId, materials) {
        const staircaseIds = {
            hall: ["mainStairUp"],
            upperHall: ["atticStairUp"],
            cellar: ["cellarStairUp"]
        }[roomId] || [];
        staircaseIds.forEach((id) => {
            const stair = STAIRS.find((entry) => entry.id === id);
            const steps = 14;
            const rise = 4.2 / steps;
            const run = 0.23;
            const direction = Math.sign(stair.targetPosition[2] - stair.position[2]) || 1;
            for (let index = 0; index < steps; index += 1) {
                const height = (index + 1) * rise;
                const z = stair.position[2] + direction * index * run;
                this.addBox(group, materials.darkWood, stair.position[0], height / 2, z, 1.55, height, run + 0.02);
                this.addBox(group, materials.wood, stair.position[0], height + 0.025, z, 1.62, 0.05, run + 0.04, false);
            }
            [-0.86, 0.86].forEach((offset) => {
                for (let index = 0; index < 5; index += 1) {
                    const stepIndex = index * 3;
                    const height = (stepIndex + 1) * rise;
                    this.addBox(group, materials.metal, stair.position[0] + offset, height + 0.48, stair.position[2] + direction * stepIndex * run, 0.07, 0.96, 0.07, false);
                }
                const rail = this.addBox(group, materials.darkWood, stair.position[0] + offset, 2.45, stair.position[2] + direction * 1.5, 0.1, 0.1, 3.7, false);
                rail.rotation.x = -direction * Math.atan2(4.2, steps * run);
            });
            this.addBox(group, materials.darkWood, stair.position[0] - 0.95, 0.55, stair.position[2] - direction * 0.1, 0.18, 1.1, 0.18);
            this.addBox(group, materials.darkWood, stair.position[0] + 0.95, 0.55, stair.position[2] - direction * 0.1, 0.18, 1.1, 0.18);
        });
    }

    buildRoomDecor(group, roomId, materials) {
        const room = ROOMS[roomId];
        if (roomId === "foyer" || roomId === "hall") {
            const rug = new THREE.Mesh(new THREE.PlaneGeometry(roomId === "foyer" ? 2.8 : 1.5, roomId === "foyer" ? 4.2 : 7), materials.red);
            rug.rotation.x = -Math.PI / 2;
            rug.position.set(0, 0.012, roomId === "foyer" ? 6 : -3);
            rug.receiveShadow = true;
            group.add(rug);
        }
        if (roomId === "study") {
            this.addBox(group, materials.darkWood, -11.7, 0.48, -1.8, 0.65, 0.12, 0.65);
            this.addBox(group, materials.darkWood, -11.7, 0.85, -1.55, 0.65, 0.75, 0.1);
            [-0.25, 0.25].forEach((offset) => this.addBox(group, materials.darkWood, -11.7 + offset, 0.22, -1.8, 0.08, 0.44, 0.08));
        }
        if (roomId === "living") {
            this.addBox(group, materials.metal, 11.8, 0.72, 1.8, 0.65, 0.4, 0.35);
            this.addBox(group, materials.black, 11.8, 0.74, 1.61, 0.45, 0.23, 0.03, false);
        }
        if (roomId === "kitchen") {
            this.addBox(group, materials.darkWood, 20, 0.025, 6.1, 4.2, 0.035, 2.8, false);
            [-1, 1].forEach((side) => {
                this.addBox(group, materials.darkWood, 20 + side * 1.15, 0.48, 7.2, 0.5, 0.12, 0.5);
                this.addBox(group, materials.darkWood, 20 + side * 1.15, 0.24, 7.2, 0.12, 0.48, 0.12);
            });
        }
        if (roomId === "archive") {
            for (let index = 0; index < 8; index += 1) {
                const paper = this.addBox(group, materials.paper, 4.2 + index * 0.42, 0.025, -16.2 + (index % 3) * 0.18, 0.34, 0.015, 0.24, false);
                paper.rotation.y = index * 0.31;
            }
        }
        if (roomId === "corridor") {
            const runner = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 10.5), materials.red);
            runner.rotation.x = -Math.PI / 2;
            runner.position.set(0, 0.014, -17);
            runner.receiveShadow = true;
            group.add(runner);
        }
        if (roomId === "storage") {
            [-15.5, -19].forEach((z) => {
                const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 9, 8), materials.metal);
                pipe.rotation.z = Math.PI / 2;
                pipe.position.set(-8, 3.2, z);
                group.add(pipe);
            });
        }
        if (roomId === "garage") {
            const stain = new THREE.Mesh(new THREE.CircleGeometry(1.4, 20), materials.black);
            stain.rotation.x = -Math.PI / 2;
            stain.scale.y = 1.7;
            stain.position.set(0, 0.015, -29);
            group.add(stain);
        }
        if (roomId === "cellar") {
            [-10, -7].forEach((z) => {
                const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 8, 8), materials.metal);
                pipe.rotation.z = Math.PI / 2;
                pipe.position.set(-9, 3.15, z);
                group.add(pipe);
            });
            const puddle = new THREE.Mesh(new THREE.CircleGeometry(1.25, 24), materials.glass);
            puddle.rotation.x = -Math.PI / 2;
            puddle.scale.set(1.5, 0.7, 1);
            puddle.position.set(-8.5, 0.018, -10.5);
            group.add(puddle);
        }
        if (["gallery", "suite", "bathroom"].includes(room.style)) {
            const centerX = (room.minX + room.maxX) / 2;
            const centerZ = (room.minZ + room.maxZ) / 2;
            const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.045, 8, 24), materials.metal);
            ring.rotation.x = Math.PI / 2;
            ring.position.set(centerX, 2.78, centerZ);
            group.add(ring);
            const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.8, 8), materials.metal);
            stem.position.set(centerX, 3.18, centerZ);
            group.add(stem);
            for (let index = 0; index < 6; index += 1) {
                const angle = index * Math.PI / 3;
                const x = centerX + Math.cos(angle) * 0.62;
                const z = centerZ + Math.sin(angle) * 0.62;
                const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 8), materials.bone);
                candle.position.set(x, 2.88, z);
                group.add(candle);
                const flame = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), this.bulbMaterial);
                flame.position.set(x, 3.03, z);
                group.add(flame);
            }
        }
        if (room.style === "bathroom") {
            const mirrorX = room.maxX - 0.2;
            const mirrorZ = (room.minZ + room.maxZ) / 2;
            this.addBox(group, materials.darkWood, mirrorX, 1.85, mirrorZ, 0.1, 1.7, 1.25, false);
            this.addBox(group, materials.metal, mirrorX - 0.06, 1.85, mirrorZ, 0.025, 1.48, 1.04, false);
            for (let index = 0; index < 5; index += 1) {
                const crack = this.addBox(group, materials.black, mirrorX - 0.08, 1.45 + index * 0.18, mirrorZ - 0.3 + index * 0.13, 0.015, 0.018, 0.55 - index * 0.06, false);
                crack.rotation.x = 0.35 + index * 0.28;
            }
            const stain = new THREE.Mesh(new THREE.CircleGeometry(0.34, 12), materials.red);
            stain.rotation.y = -Math.PI / 2;
            stain.position.set(mirrorX - 0.09, 1.15, mirrorZ + 0.12);
            group.add(stain);
        }
        if (room.style === "attic") {
            for (let index = 0; index < 4; index += 1) {
                const stain = new THREE.Mesh(new THREE.CircleGeometry(0.18 + index * 0.05, 10), materials.black);
                stain.rotation.x = -Math.PI / 2;
                stain.scale.y = 1.8;
                stain.position.set(room.minX + 1.4 + index * 1.7, 0.016, room.maxZ - 1.1);
                group.add(stain);
            }
        }
        const pictureX = room.minX + 0.18;
        const pictureZ = (room.minZ + room.maxZ) / 2;
        if (roomId !== "cellar") {
            this.addBox(group, materials.darkWood, pictureX, 2.05, pictureZ, 0.08, 1.05, 0.85, false);
            this.addBox(group, materials.black, pictureX + 0.05, 2.05, pictureZ, 0.03, 0.82, 0.62, false);
        }
    }

    buildPickups(group, roomId, materials) {
        this.pickups.filter((pickup) => pickup.room === roomId).forEach((pickup) => {
            if (!this.isPickupAvailable(pickup)) return;
            this.buildPickupVisual(group, pickup, materials);
        });
    }

    buildPickupVisual(group, pickup, materials = {}) {
        const visual = new THREE.Group();
        visual.position.set(...pickup.position);
        if (pickup.type === "clue") {
            const note = this.addBox(visual, materials.paper, 0, 0, 0, 0.48, 0.025, 0.34, false);
            note.rotation.y = 0.18;
        } else if (pickup.type === "book") {
            this.addBox(visual, materials.red || this.pickupMaterials.rust, 0, 0, 0, 0.42, 0.09, 0.56, false);
            this.addBox(visual, materials.paper || this.pickupMaterials.batteryCap, 0.04, 0, 0, 0.36, 0.06, 0.5, false);
            this.addBox(visual, materials.bone || this.pickupMaterials.batteryCap, -0.14, 0.01, 0, 0.035, 0.07, 0.56, false);
        } else if (pickup.type === "battery") {
            this.addBox(visual, this.pickupMaterials.battery, 0, 0, 0, 0.2, 0.34, 0.2, false);
            this.addBox(visual, this.pickupMaterials.batteryCap, 0, 0.18, 0, 0.12, 0.04, 0.12, false);
        } else {
            const materialKey = pickup.item.replace("Key", "").replace("rusted", "rust");
            const material = this.pickupMaterials[materialKey] || this.pickupMaterials.iron;
            const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 6, 14), material);
            ring.position.x = -0.14;
            visual.add(ring);
            this.addBox(visual, material, 0.12, 0, 0, 0.38, 0.045, 0.045, false);
            this.addBox(visual, material, 0.27, 0.045, 0, 0.05, 0.09, 0.045, false);
            visual.rotation.x = -0.35;
        }
        visual.userData.pickupId = pickup.id;
        visual.userData.baseY = pickup.position[1];
        group.add(visual);
        this.pickupVisuals.set(pickup.id, visual);
        return visual;
    }

    buildCobwebs(group, room) {
        const corners = [
            [room.minX + 0.03, room.minZ + 0.03, 1, 1],
            [room.maxX - 0.03, room.minZ + 0.03, -1, 1]
        ];
        const positions = [];
        corners.forEach(([x, z, directionX, directionZ]) => {
            for (let ray = 0; ray < 6; ray += 1) {
                const angle = ray * Math.PI / 12;
                positions.push(x, WALL_HEIGHT - 0.03, z);
                positions.push(
                    x + directionX * Math.cos(angle) * 1.15,
                    WALL_HEIGHT - Math.sin(angle) * 1.15,
                    z + directionZ * Math.cos(angle) * 1.15
                );
            }
            for (let ring = 1; ring <= 3; ring += 1) {
                const radius = ring * 0.28;
                for (let segment = 0; segment < 5; segment += 1) {
                    const angleA = segment * Math.PI / 12;
                    const angleB = (segment + 1) * Math.PI / 12;
                    positions.push(
                        x + directionX * Math.cos(angleA) * radius,
                        WALL_HEIGHT - Math.sin(angleA) * radius,
                        z + directionZ * Math.cos(angleA) * radius,
                        x + directionX * Math.cos(angleB) * radius,
                        WALL_HEIGHT - Math.sin(angleB) * radius,
                        z + directionZ * Math.cos(angleB) * radius
                    );
                }
            }
        });
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
        group.add(new THREE.LineSegments(geometry, this.webMaterial));
    }

    buildDust(group, room, roomId) {
        const random = seededRandom(roomId.length * 971 + room.minX * 17);
        const count = roomId === "cellar" ? 170 : 100;
        const positions = new Float32Array(count * 3);
        for (let index = 0; index < count; index += 1) {
            positions[index * 3] = room.minX + 0.4 + random() * (room.maxX - room.minX - 0.8);
            positions[index * 3 + 1] = 0.2 + random() * 3.1;
            positions[index * 3 + 2] = room.minZ + 0.4 + random() * (room.maxZ - room.minZ - 0.8);
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
        const dust = new THREE.Points(geometry, this.dustMaterial);
        group.add(dust);
        this.dustGroups.set(roomId, dust);
    }

    buildLight(group, room, materials, roomId) {
        const light = new THREE.PointLight(room.lightColor, room.lightIntensity, room.outdoor ? 18 : 10, 2);
        light.position.set(...room.light);
        light.userData.baseIntensity = room.lightIntensity;
        group.add(light);
        this.roomLights.set(roomId, light);
        if (room.outdoor) return;
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 6), materials.metal);
        cord.position.set(room.light[0], WALL_HEIGHT - 0.21, room.light[2]);
        group.add(cord);
        const shade = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.22, 12, 1, true), materials.darkWood);
        shade.position.set(room.light[0], WALL_HEIGHT - 0.48, room.light[2]);
        group.add(shade);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), this.bulbMaterial);
        bulb.position.set(room.light[0], WALL_HEIGHT - 0.61, room.light[2]);
        group.add(bulb);
    }

    setThreat(value) {
        this.threat = Math.max(0, Math.min(1, value));
        this.dustMaterial.opacity = 0.3 + this.threat * 0.12;
    }

    triggerFlicker(roomId, duration = 2.8) {
        this.flickerUntil.set(roomId, this.time + duration);
    }

    updateWindowWeather(dt, weather) {
        this.windowWeatherTimer += dt;
        if (this.windowWeatherTimer < 1 / 30) return;
        const step = Math.min(0.12, this.windowWeatherTimer);
        this.windowWeatherTimer = 0;
        const wind = weather.wind ?? 0.55;
        const lightning = weather.lightning ?? 0;
        this.groups.forEach((group, id) => {
            if (!this.nearRooms.has(id)) return;
            group.userData.windowEffects?.forEach((effect) => {
                effect.glass.material.emissiveIntensity = 0.35 + lightning * 3.4;
                effect.flash.intensity = lightning * 11;
                effect.flash.visible = lightning > 0.004;
                const positions = effect.rain.geometry.attributes.position.array;
                for (let index = 0; index < effect.speeds.length; index += 1) {
                    const offset = index * 6;
                    const fall = effect.speeds[index] * step * (weather.rain ?? 1);
                    positions[offset + 1] -= fall;
                    positions[offset + 4] -= fall;
                    positions[offset + 2] += step * wind * 0.1;
                    positions[offset + 5] += step * wind * 0.1;
                    if (positions[offset + 1] < effect.minY) {
                        positions[offset + 1] = effect.maxY;
                        positions[offset + 4] = effect.maxY;
                        if (positions[offset + 2] > effect.maxZ) {
                            positions[offset + 2] = effect.minZ;
                            positions[offset + 5] = effect.minZ;
                        }
                    }
                }
                effect.rain.geometry.attributes.position.needsUpdate = true;
            });
        });
    }

    updateLightBudget(playerPosition) {
        const distances = ROOM_IDS
            .filter((id) => this.loadedRooms.has(id))
            .map((id) => ({
                id,
                distance: distanceToRoom(playerPosition.x, playerPosition.z, ROOMS[id], playerPosition.y)
            }))
            .sort((a, b) => a.distance - b.distance);
        const budget = new Set(distances.slice(0, this.lightBudgetSize).map((entry) => entry.id));
        if (this.currentRoom) budget.add(this.currentRoom);
        this.nearRooms = budget;
        const lightning = this.weather.lightning || 0;
        this.roomLights.forEach((light, id) => {
            light.visible = budget.has(id);
        });
        this.groups.forEach((group, id) => {
            const active = budget.has(id);
            group.userData.windowEffects?.forEach((effect) => {
                effect.flash.visible = active && lightning > 0.004;
                effect.rain.visible = active;
            });
            group.userData.gardenLights?.forEach(({ light }) => {
                if (!light) return;
                light.getWorldPosition(this.lightWorld);
                const dx = this.lightWorld.x - playerPosition.x;
                const dz = this.lightWorld.z - playerPosition.z;
                light.visible = active && dx * dx + dz * dz < 256;
            });
            if (group.userData.lightningLight) {
                group.userData.lightningLight.visible = active && lightning > 0.004;
            }
        });
    }

    update(dt, playerPosition, weather = this.weather) {
        if (this.disposed) return;
        this.weather = weather;
        this.time += dt;
        const roomId = getRoomAt(playerPosition.x, playerPosition.z, playerPosition.y);
        if (roomId !== this.currentRoom) {
            this.currentRoom = roomId;
            if (roomId) {
                this.ensureRoom(roomId).catch((error) => this.callbacks.onError(error));
                this.callbacks.onRoomChange(roomId);
            }
        }
        ROOM_IDS.forEach((id) => {
            if (this.loadedRooms.has(id) || this.loadingRooms.has(id)) return;
            if (distanceToRoom(playerPosition.x, playerPosition.z, ROOMS[id], playerPosition.y) < 4.2) {
                this.ensureRoom(id, { quiet: true }).catch((error) => this.callbacks.onError(error));
            }
        });

        this.preloadTimer += dt;
        if (this.preloadTimer >= 0.3) {
            this.preloadTimer = 0;
            const candidate = ROOM_IDS
                .filter((id) => !this.loadedRooms.has(id) && !this.loadingRooms.has(id))
                .map((id) => ({
                    id,
                    distance: distanceToRoom(playerPosition.x, playerPosition.z, ROOMS[id], playerPosition.y)
                }))
                .filter((entry) => entry.distance < 8.6)
                .sort((a, b) => a.distance - b.distance)[0];
            if (candidate) this.ensureRoom(candidate.id, { quiet: true }).catch((error) => this.callbacks.onError(error));
        }

        this.lightBudgetTimer += dt;
        if (this.lightBudgetTimer >= 0.4 || this.nearRooms.size === 0) {
            this.lightBudgetTimer = 0;
            this.updateLightBudget(playerPosition);
        }

        DOORS.forEach((door) => {
            const target = this.doorStates[door.id].open ? doorOpenSign(door) * Math.PI / 2 : 0;
            this.doorAngles[door.id] += (target - this.doorAngles[door.id]) * Math.min(1, dt * 5.5);
            const pivot = this.doorVisuals.get(door.id);
            if (pivot) pivot.rotation.y = this.doorAngles[door.id];
        });

        this.updateStorageVisuals(dt);

        this.pickupVisuals.forEach((visual, id) => {
            if (!visual.visible || visual.userData.dropped) return;
            visual.rotation.y += dt * 0.65;
            visual.position.y = visual.userData.baseY + Math.sin(this.time * 2.1 + id.length) * 0.035;
        });

        this.visualTimer += dt;
        if (this.visualTimer >= 0.05) {
            this.visualTimer = 0;
            this.roomLights.forEach((light, id) => {
                if (!light.visible) return;
                const base = light.userData.baseIntensity;
                if ((this.flickerUntil.get(id) || 0) > this.time) {
                    light.intensity = Math.random() < 0.28 ? 0.08 : base * (0.35 + Math.random() * 0.65);
                } else {
                    const dread = 1 - this.threat * 0.16;
                    const pulse = Math.max(0, Math.sin(this.time * 2.3 + id.length) - 0.92) * this.threat;
                    light.intensity = base * dread * (0.92 + Math.sin(this.time * 2.3 + id.length) * 0.045 - pulse * 0.55);
                }
                light.intensity += base * (this.weather.lightning || 0) * 0.38;
            });
            this.dustGroups.forEach((dust) => {
                dust.rotation.y += 0.05 * (0.006 + (this.weather.wind || 0) * 0.004);
            });
        }
        this.updateWindowWeather(dt, this.weather);
        this.outdoorTimer += dt;
        if (this.outdoorTimer >= 1 / 30) {
            const outdoorStep = Math.min(0.12, this.outdoorTimer);
            this.outdoorTimer = 0;
            this.groups.forEach((group, id) => {
                if (ROOMS[id].outdoor && this.nearRooms.has(id)) updateOutdoorArea(group, outdoorStep, this.time, this.weather);
            });
        }

        this.unloadTimer += dt;
        if (this.unloadTimer > 2) {
            this.unloadTimer = 0;
            ROOM_IDS.forEach((id) => {
                if (!this.loadedRooms.has(id) || id === roomId || id === "foyer") return;
                if (distanceToRoom(playerPosition.x, playerPosition.z, ROOMS[id], playerPosition.y) > 10.5) this.unloadRoom(id);
            });
        }
    }

    registerOutdoorColliders(colliders) {
        colliders.forEach((collider) => {
            if (this.colliders.some((entry) => entry.id === collider.id)) return;
            this.colliders.push(collider);
            const bucket = this.collidersByFloor.get(collider.floor);
            if (bucket) bucket.push(collider);
            else this.collidersByFloor.set(collider.floor, [collider]);
        });
    }

    clearRoomReferences(id) {
        DOORS.filter((door) => door.room === id).forEach((door) => this.doorVisuals.delete(door.id));
        this.pickups.filter((pickup) => pickup.room === id).forEach((pickup) => this.pickupVisuals.delete(pickup.id));
        [...this.storageVisuals.keys()].filter((containerId) => this.getStorage(containerId)?.room === id).forEach((containerId) => {
            this.storageVisuals.delete(containerId);
            this.storageProgress.delete(containerId);
        });
        this.roomLights.delete(id);
        this.dustGroups.delete(id);
    }

    unloadRoom(id) {
        this.roomGenerations.set(id, (this.roomGenerations.get(id) || 0) + 1);
        if (this.loadingRooms.has(id)) this.loadingRooms.delete(id);
        const group = this.groups.get(id);
        if (!group) return;
        this.scene.remove(group);
        group.traverse((object) => {
            object.geometry?.dispose();
        });
        group.userData.disposableMaterials?.forEach((material) => material.dispose());
        this.clearRoomReferences(id);
        this.groups.delete(id);
        this.loadedRooms.delete(id);
    }

    getStats() {
        return {
            loadedRooms: [...this.loadedRooms],
            loadingRooms: [...this.loadingRooms.keys()],
            colliders: this.colliders.length,
            collected: this.collected.size
        };
    }

    dispose() {
        if (this.disposed) return;
        this.disposed = true;
        ROOM_IDS.forEach((id) => this.unloadRoom(id));
        this.clearDroppedItems();
        this.webMaterial.dispose();
        this.dustMaterial.dispose();
        this.rainMaterial.dispose();
        this.bulbMaterial.dispose();
        Object.values(this.pickupMaterials).forEach((material) => material.dispose());
        this.colliders.length = 0;
        this.collidersByFloor.clear();
        this.doorCollidersByFloor.clear();
    }
}

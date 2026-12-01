import { normalizeDifficulty } from "./difficulty.js";
import {
    BOOK_IDS,
    CLUE_IDS,
    DOORS,
    DOOR_IDS,
    ENEMY_STATES,
    HIDING_SPOTS,
    KEY_IDS,
    OBJECTIVE_IDS,
    PICKUPS,
    PICKUP_IDS,
    PUZZLES,
    ROOM_IDS,
    ROOMS,
    STAIRS,
    getFloorForY
} from "./room-data.js";
import { getCatchRestartDay, getDayCheckpoint, getDayEncounterTime, normalizeDay } from "./progression.js";
import { APPEARANCE_IDS } from "./scripted-appearances.js";
import { STORAGE_CONTAINER_IDS } from "./storage-data.js";
import { normalizeScareState } from "./scare-director.js";
import {
    PICKUP_LAYOUT_VERSION,
    createLegacyPickupLayout,
    createPickupLayout,
    normalizePickupLayout
} from "./pickup-layout.js";

export const SAVE_KEY = "behindTheDark_save_v7";
const LEGACY_SAVE_KEYS = ["behindTheDark_save_v6", "behindTheDark_save_v5", "behindTheDark_save_v4", "behindTheDark_save_v3"];
export const SAVE_VERSION = 7;

const finiteNumber = (value) => typeof value === "number" && Number.isFinite(value);
const vector = (value) => Array.isArray(value) && value.length === 3 && value.every(finiteNumber);
const stringList = (value, allowed) => Array.isArray(value)
    ? [...new Set(value.filter((item) => allowed.includes(item)))]
    : [];

function validPosition(value) {
    return vector(value)
        && value[0] >= -30 && value[0] <= 30
        && value[1] >= -5 && value[1] <= 12
        && value[2] >= -45 && value[2] <= 34;
}

function validGroundPosition(value) {
    return vector(value)
        && value[0] >= -30 && value[0] <= 30
        && value[1] >= -5 && value[1] <= 12
        && value[2] >= -45 && value[2] <= 34;
}

function isStairTraversalPosition(value) {
    return STAIRS.some((stair) => {
        const [startX, startY, startZ] = stair.position;
        const [endX, endY, endZ] = stair.targetPosition;
        const deltaX = endX - startX;
        const deltaZ = endZ - startZ;
        const lengthSquared = deltaX * deltaX + deltaZ * deltaZ;
        const amount = lengthSquared > 0
            ? Math.max(0, Math.min(1, ((value[0] - startX) * deltaX + (value[2] - startZ) * deltaZ) / lengthSquared))
            : 0;
        const distance = Math.hypot(value[0] - (startX + deltaX * amount), value[2] - (startZ + deltaZ * amount));
        return distance <= 1.25
            && value[1] >= Math.min(startY, endY) - 0.25
            && value[1] <= Math.max(startY, endY) + 0.25;
    });
}

function validRoomPosition(value, roomId, allowStairs = false) {
    if (!validPosition(value) || !ROOM_IDS.includes(roomId)) return false;
    const room = ROOMS[roomId];
    if (!room) return false;
    if (value[0] < room.minX - 1.5 || value[0] > room.maxX + 1.5) return false;
    if (value[2] < room.minZ - 1.5 || value[2] > room.maxZ + 1.5) return false;
    return getFloorForY(value[1]) === room.floor || (allowStairs && isStairTraversalPosition(value));
}

function roomPosition(value, roomId, correctFloor = false) {
    const position = [...value];
    const room = ROOMS[roomId];
    if (correctFloor && room && getFloorForY(position[1]) !== room.floor) {
        position[1] = room.baseY + 1.65;
    }
    return position;
}

function normalizeEnemy(value) {
    if (!value || !validGroundPosition(value.position) || !ENEMY_STATES.includes(value.state)) return null;
    return {
        position: [...value.position],
        yaw: finiteNumber(value.yaw) ? value.yaw : 0,
        state: value.state,
        lastKnown: validGroundPosition(value.lastKnown) ? [...value.lastKnown] : null,
        patrolIndex: finiteNumber(value.patrolIndex) ? Math.max(0, Math.floor(value.patrolIndex)) : 0,
        awareness: finiteNumber(value.awareness) ? Math.max(0, Math.min(1, value.awareness)) : 0,
        active: value.active === true
    };
}

export function normalizeSave(input) {
    if (!input || typeof input !== "object" || ![3, 4, 5, 6, SAVE_VERSION].includes(input.version)) return null;
    if (!["active", "completed"].includes(input.status)) return null;
    const legacyPositions = input.version < SAVE_VERSION;
    if (!input.player || !(legacyPositions ? validPosition(input.player.position) : validRoomPosition(input.player.position, input.player.room, true)) || !ROOM_IDS.includes(input.player.room)) return null;
    if (!finiteNumber(input.player.yaw) || !finiteNumber(input.player.pitch)) return null;
    if (!input.inventory || typeof input.inventory !== "object") return null;
    if (!input.checkpoint || !(legacyPositions ? validPosition(input.checkpoint.position) : validRoomPosition(input.checkpoint.position, input.checkpoint.room)) || !ROOM_IDS.includes(input.checkpoint.room)) return null;
    if (!finiteNumber(input.checkpoint.yaw)) return null;
    if (!finiteNumber(input.elapsed) || input.elapsed < 0) return null;
    if (!finiteNumber(input.battery) || input.battery < 0 || input.battery > 100) return null;
    if (typeof input.flashlight !== "boolean") return null;

    const day = normalizeDay(input.day);
    const puzzles = Object.fromEntries(PUZZLES.map((puzzle) => [puzzle.id, input.puzzles?.[puzzle.id] === true]));
    const pickupLayout = input.pickupLayout
        ? normalizePickupLayout(input.pickupLayout, input.layoutSeed)
        : input.version < SAVE_VERSION
            ? createLegacyPickupLayout()
            : normalizePickupLayout(null, input.layoutSeed);
    const pickupContainerPuzzle = (id) => pickupLayout.pickups[id]?.containerPuzzle
        || PICKUPS.find((entry) => entry.id === id)?.container
        || null;
    const droppedItems = Array.isArray(input.droppedItems)
        ? input.droppedItems
            .filter((item) => item && typeof item.id === "string" && item.id.length <= 80 && validGroundPosition(item.position))
            .slice(0, 20)
            .map((item) => ({ id: item.id, position: [...item.position] }))
        : [];
    const uniqueDroppedItems = [...new Map(droppedItems.map((item) => [item.id, item])).values()];
    const keys = stringList(input.inventory.keys, KEY_IDS).filter((id) => {
        const containerPuzzle = pickupContainerPuzzle(id);
        return !containerPuzzle || puzzles[containerPuzzle];
    });
    const clues = stringList(input.inventory.clues, CLUE_IDS);
    const books = stringList(input.inventory.books, BOOK_IDS);
    let batteries = finiteNumber(input.inventory.batteries)
        ? Math.max(0, Math.min(9, Math.floor(input.inventory.batteries)))
        : 0;
    const unlockedDoors = stringList(input.unlockedDoors, DOOR_IDS).filter((id) => {
        const door = DOORS.find((entry) => entry.id === id);
        return (!door.required || keys.includes(door.required)) && (!door.puzzle || puzzles[door.puzzle]);
    });
    const openDoors = stringList(input.openDoors, DOOR_IDS).filter((id) => unlockedDoors.includes(id));
    const openContainers = stringList(input.openContainers, STORAGE_CONTAINER_IDS).filter((id) => {
        if (id === "archive-cabinet") return puzzles.archiveCabinet;
        if (id === "gallery-bookshelf") return puzzles.libraryOrder;
        return true;
    });
    DOORS.filter((door) => !door.required && !door.puzzle).forEach((door) => {
        if (!unlockedDoors.includes(door.id)) unlockedDoors.push(door.id);
    });
    const batteryPickups = PICKUPS.filter((pickup) => pickup.type === "battery");
    const hasPickupState = Array.isArray(input.collectedPickups);
    const collectedPickups = stringList(input.collectedPickups, PICKUP_IDS).filter((id) => {
        const pickup = PICKUPS.find((entry) => entry.id === id);
        const containerPuzzle = pickupContainerPuzzle(id);
        if (containerPuzzle && !puzzles[containerPuzzle]) return false;
        if (pickup.type === "battery") {
            return hasPickupState || batteryPickups.findIndex((entry) => entry.id === id) < batteries;
        }
        if (pickup.type === "key") return keys.includes(pickup.item);
        if (pickup.type === "clue") return clues.includes(pickup.item);
        return books.includes(pickup.item);
    });
    PICKUPS.forEach((pickup) => {
        const containerPuzzle = pickupContainerPuzzle(pickup.id);
        if (containerPuzzle && !puzzles[containerPuzzle]) return;
        const collected = pickup.type === "battery"
            ? !hasPickupState && batteryPickups.findIndex((entry) => entry.id === pickup.id) < batteries
            : pickup.type === "key" ? keys.includes(pickup.item)
                : pickup.type === "clue" ? clues.includes(pickup.item) : books.includes(pickup.item);
        if (collected && !collectedPickups.includes(pickup.id)) collectedPickups.push(pickup.id);
    });
    if (hasPickupState) {
        batteries = Math.max(0, Math.min(9,
            collectedPickups.filter((id) => batteryPickups.some((pickup) => pickup.id === id)).length - uniqueDroppedItems.length
        ));
    }
    const enemy = normalizeEnemy(input.enemy);
    const encounterAt = getDayEncounterTime(day);
    const dayElapsed = finiteNumber(input.dayElapsed)
        ? Math.max(0, input.dayElapsed)
        : day > 1 ? 0 : input.elapsed;
    const horror = {
        encounterAt,
        appeared: input.horror?.appeared === true || dayElapsed >= encounterAt
    };
    const playerPosition = roomPosition(input.player.position, input.player.room, legacyPositions);
    const checkpointPosition = roomPosition(input.checkpoint.position, input.checkpoint.room, legacyPositions);
    const dayCheckpoint = input.dayCheckpoint && (legacyPositions ? validPosition(input.dayCheckpoint.position) : validRoomPosition(input.dayCheckpoint.position, input.dayCheckpoint.room)) && ROOM_IDS.includes(input.dayCheckpoint.room) && finiteNumber(input.dayCheckpoint.yaw)
        ? { position: roomPosition(input.dayCheckpoint.position, input.dayCheckpoint.room, legacyPositions), yaw: input.dayCheckpoint.yaw, room: input.dayCheckpoint.room }
        : { position: [...checkpointPosition], yaw: input.checkpoint.yaw, room: input.checkpoint.room };
    const hidingSpot = HIDING_SPOTS.find((spot) => spot.id === input.hiding?.spotId);
    const hiding = hidingSpot && validRoomPosition(input.hiding.position, hidingSpot.room) && validRoomPosition(input.hiding.returnPosition, hidingSpot.room) && input.player.room === hidingSpot.room
        ? {
            spotId: hidingSpot.id,
            position: roomPosition(input.hiding.position, hidingSpot.room),
            returnPosition: roomPosition(input.hiding.returnPosition, hidingSpot.room),
            yaw: finiteNumber(input.hiding.yaw) ? input.hiding.yaw : 0
        }
        : null;
    const lives = Number.isInteger(input.lives) ? Math.max(0, Math.min(3, input.lives)) : 3;

    return {
        version: SAVE_VERSION,
        status: input.status,
        savedAt: finiteNumber(input.savedAt) ? input.savedAt : null,
        difficulty: normalizeDifficulty(input.difficulty),
        day,
        lives,
        player: {
            position: playerPosition,
            yaw: input.player.yaw,
            pitch: Math.max(-1.4, Math.min(1.4, input.player.pitch)),
            room: input.player.room,
            stamina: finiteNumber(input.player.stamina) ? Math.max(0, Math.min(100, input.player.stamina)) : 100
        },
        inventory: { keys, clues, books, batteries },
        collectedPickups,
        layoutVersion: PICKUP_LAYOUT_VERSION,
        layoutSeed: pickupLayout.seed,
        pickupLayout,
        objectives: stringList(input.objectives, OBJECTIVE_IDS),
        unlockedDoors,
        openDoors,
        openContainers,
        puzzles,
        flashlight: input.flashlight,
        battery: input.battery,
        elapsed: input.elapsed,
        dayElapsed,
        scriptedAppearances: stringList(input.scriptedAppearances, APPEARANCE_IDS),
        scareDirector: normalizeScareState(input.scareDirector, input.elapsed),
        horror,
        checkpoint: {
            position: checkpointPosition,
            yaw: input.checkpoint.yaw,
            room: input.checkpoint.room
        },
        dayCheckpoint,
        hiding,
        droppedItems: uniqueDroppedItems,
        enemy
    };
}

export function createNewSave(difficulty = "medium", options = {}) {
    const pickupLayout = options.pickupLayout
        ? normalizePickupLayout(options.pickupLayout, options.layoutSeed)
        : createPickupLayout(options.layoutSeed);
    return {
        version: SAVE_VERSION,
        status: "active",
        savedAt: Date.now(),
        difficulty: normalizeDifficulty(difficulty),
        day: 1,
        lives: 3,
        player: {
            position: [...ROOMS.foyer.checkpoint],
            yaw: 0,
            pitch: 0,
            room: "foyer",
            stamina: 100
        },
        inventory: { keys: [], clues: [], books: [], batteries: 0 },
        collectedPickups: [],
        layoutVersion: PICKUP_LAYOUT_VERSION,
        layoutSeed: pickupLayout.seed,
        pickupLayout,
        objectives: [],
        puzzles: Object.fromEntries(PUZZLES.map((puzzle) => [puzzle.id, false])),
        unlockedDoors: DOORS.filter((door) => !door.required && !door.puzzle).map((door) => door.id),
        openDoors: DOORS.filter((door) => door.initialOpen).map((door) => door.id),
        openContainers: [],
        flashlight: false,
        battery: 100,
        elapsed: 0,
        dayElapsed: 0,
        scriptedAppearances: [],
        scareDirector: normalizeScareState(null, 0),
        horror: { encounterAt: getDayEncounterTime(1), appeared: false },
        checkpoint: {
            position: [...ROOMS.foyer.checkpoint],
            yaw: 0,
            room: "foyer"
        },
        dayCheckpoint: getDayCheckpoint(1),
        hiding: null,
        droppedItems: [],
        enemy: {
            position: [-11, 0, -2],
            yaw: 0,
            state: "patrol",
            lastKnown: null,
            patrolIndex: 0,
            awareness: 0,
            active: false
        }
    };
}

export function createCatchRestart(input) {
    const save = normalizeSave(input);
    if (!save || save.lives <= 1) return null;
    const lives = save.lives - 1;
    const restartDay = getCatchRestartDay(save.day);
    if (restartDay === 1 && save.day === 4) {
        return normalizeSave({
            ...createNewSave(save.difficulty, { pickupLayout: save.pickupLayout, layoutSeed: save.layoutSeed }),
            lives
        });
    }
    const dayCheckpoint = getDayCheckpoint(restartDay);
    return normalizeSave({
        ...save,
        status: "active",
        savedAt: Date.now(),
        lives,
        player: { ...dayCheckpoint, pitch: 0, stamina: 100 },
        checkpoint: { ...dayCheckpoint },
        dayCheckpoint,
        hiding: null,
        flashlight: false,
        dayElapsed: 0,
        horror: { encounterAt: getDayEncounterTime(restartDay), appeared: false },
        enemy: createNewSave(save.difficulty).enemy
    });
}

function getDefaultStorage() {
    try {
        return globalThis.localStorage ?? null;
    } catch {
        return null;
    }
}

export class SaveManager {
    constructor(key = SAVE_KEY, storage = getDefaultStorage()) {
        this.key = key;
        this.storage = storage;
        this.listeners = new Set();
        this.lastError = null;
    }

    subscribe(listener) {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }

    notify() {
        this.listeners.forEach((listener) => listener(this));
    }

    load() {
        if (!this.storage) return null;
        let accessedKey = this.key;
        try {
            const primary = this.storage.getItem(this.key);
            let legacyKey = null;
            let raw = primary;
            if (!raw && this.key === SAVE_KEY) {
                legacyKey = LEGACY_SAVE_KEYS.find((key) => this.storage.getItem(key));
                if (legacyKey) raw = this.storage.getItem(legacyKey);
            }
            if (!raw) return null;
            accessedKey = legacyKey || this.key;
            const save = normalizeSave(JSON.parse(raw));
            if (!save) {
                this.storage.removeItem(accessedKey);
                this.lastError = "The saved game was invalid and has been ignored.";
                this.notify();
                return null;
            }
            if (legacyKey) {
                this.storage.setItem(this.key, JSON.stringify(save));
                this.storage.removeItem(legacyKey);
            }
            this.lastError = null;
            return save;
        } catch {
            try {
                this.storage.removeItem(accessedKey);
            } catch {
                this.lastError = "The saved game could not be read.";
            }
            this.lastError ||= "The saved game could not be read.";
            this.notify();
            return null;
        }
    }

    hasUnfinished() {
        const save = this.load();
        return Boolean(save && save.status === "active");
    }

    save(snapshot) {
        const save = normalizeSave(snapshot);
        if (!save) {
            this.lastError = "The current game state could not be saved.";
            return null;
        }
        if (!this.storage) {
            this.lastError = "Local storage is unavailable in this browser.";
            return null;
        }
        save.savedAt = Date.now();
        try {
            this.storage.setItem(this.key, JSON.stringify(save));
            this.lastError = null;
            this.notify();
            return save;
        } catch {
            this.lastError = "The browser could not store the save. Check available storage space.";
            return null;
        }
    }

    markCompleted(snapshot) {
        return this.save({ ...snapshot, status: "completed" });
    }

    clear() {
        try {
            this.storage?.removeItem(this.key);
            this.lastError = null;
            this.notify();
        } catch {
            this.lastError = "The saved game could not be removed.";
        }
    }

    getSummary() {
        const save = this.load();
        if (!save) return null;
        return {
            room: ROOMS[save.player.room]?.name || "Unknown room",
            day: save.day,
            lives: save.lives,
            keys: save.inventory.keys.length,
            clues: save.inventory.clues.length,
            books: save.inventory.books.length,
            elapsed: save.elapsed,
            savedAt: save.savedAt,
            difficulty: save.difficulty,
            status: save.status
        };
    }
}

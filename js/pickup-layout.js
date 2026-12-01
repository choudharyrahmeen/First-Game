import { BOOK_IDS, CLUE_IDS, KEY_IDS, PICKUPS, ROOMS } from "./room-data.js";

export const PICKUP_LAYOUT_VERSION = 1;
export const RANDOMIZED_PICKUP_IDS = PICKUPS
    .filter((pickup) => pickup.type === "key" || pickup.type === "clue" || pickup.type === "book")
    .map((pickup) => pickup.id);

const ROOM_REQUIREMENTS = {
    bedroom: ["brassKey"],
    cellar: ["brassKey", "ironKey"],
    kitchen: ["brassKey", "ironKey", "copperKey"],
    archive: ["brassKey", "ironKey", "copperKey", "silverKey"]
};

const ITEM_REQUIREMENTS = {
    brassKey: [],
    ironKey: ["brassKey"],
    copperKey: ["brassKey", "ironKey"],
    silverKey: ["brassKey", "ironKey", "copperKey"],
    rustedKey: ["brassKey", "ironKey", "copperKey", "silverKey"]
};

const ALL_KEYS = [...KEY_IDS];

function defineSlot(id, room, position, options = {}) {
    return {
        id,
        room,
        position,
        requiredKeys: [...(ROOM_REQUIREMENTS[room] || [])],
        kind: options.kind || "surface",
        containerId: options.containerId || null,
        containerPuzzle: options.containerPuzzle || null,
        excludedItems: options.excludedItems || []
    };
}

export const PICKUP_SLOTS = [
    defineSlot("foyer-console-left", "foyer", [2.15, 1.06, 8.7]),
    defineSlot("foyer-console-right", "foyer", [3.45, 1.06, 8.7]),
    defineSlot("foyer-console-drawer", "foyer", [2.8, 0.58, 8.7], { kind: "storage", containerId: "foyer-console-drawer" }),

    defineSlot("study-desk-left", "study", [-10.85, 0.98, -3.45]),
    defineSlot("study-desk-center", "study", [-9.85, 0.98, -3.45]),
    defineSlot("study-desk-back", "study", [-10.85, 0.98, -4.15]),
    defineSlot("study-desk-drawer", "study", [-9.05, 0.5, -3.55], { kind: "storage", containerId: "study-desk-drawer" }),
    defineSlot("study-shelf-low", "study", [-12.98, 0.72, -1.65], { kind: "storage", containerId: "study-bookshelf" }),
    defineSlot("study-shelf-high", "study", [-12.98, 1.88, -0.35], { kind: "storage", containerId: "study-bookshelf" }),

    defineSlot("living-table-left", "living", [8.25, 0.7, 1.8]),
    defineSlot("living-table-center", "living", [9, 0.7, 1.8]),
    defineSlot("living-table-right", "living", [9.75, 0.7, 1.8]),

    defineSlot("bedroom-nightstand-drawer", "bedroom", [7, 0.5, -9.5], { kind: "storage", containerId: "bedroom-nightstand-drawer" }),
    defineSlot("bedroom-wardrobe-lower", "bedroom", [12.95, 0.72, -5], { kind: "storage", containerId: "bedroom-wardrobe" }),
    defineSlot("bedroom-wardrobe-upper", "bedroom", [12.95, 1.78, -5], { kind: "storage", containerId: "bedroom-wardrobe" }),
    defineSlot("bedroom-bed", "bedroom", [10.5, 0.96, -10.5]),

    defineSlot("cellar-crate-large", "cellar", [-11.5, 0.82, -11.5], { kind: "storage", containerId: "cellar-crate-large" }),
    defineSlot("cellar-crate-small", "cellar", [-12.7, 0.62, -8.3], { kind: "storage", containerId: "cellar-crate-small" }),
    defineSlot("cellar-shelf-low", "cellar", [-12.98, 0.72, -12.6], { kind: "storage", containerId: "cellar-shelf" }),
    defineSlot("cellar-shelf-high", "cellar", [-12.98, 1.86, -11.4], { kind: "storage", containerId: "cellar-shelf" }),

    defineSlot("kitchen-counter-0", "kitchen", [24.55, 0.52, -1.6], { kind: "storage", containerId: "kitchen-counter-0" }),
    defineSlot("kitchen-counter-1", "kitchen", [24.55, 0.52, 0.2], { kind: "storage", containerId: "kitchen-counter-1" }),
    defineSlot("kitchen-counter-2", "kitchen", [24.55, 0.52, 2], { kind: "storage", containerId: "kitchen-counter-2" }),
    defineSlot("kitchen-counter-3", "kitchen", [24.55, 0.52, 3.8], { kind: "storage", containerId: "kitchen-counter-3" }),
    defineSlot("kitchen-counter-4", "kitchen", [24.55, 0.52, 5.6], { kind: "storage", containerId: "kitchen-counter-4" }),
    defineSlot("kitchen-island-drawer", "kitchen", [19, 0.5, 1.2], { kind: "storage", containerId: "kitchen-island-drawer" }),
    defineSlot("kitchen-pantry", "kitchen", [15, 1.15, -3.9], { kind: "storage", containerId: "kitchen-pantry" }),
    defineSlot("kitchen-table-left", "kitchen", [19, 0.95, 6.1]),
    defineSlot("kitchen-table-center", "kitchen", [20, 0.95, 6.1]),
    defineSlot("kitchen-table-right", "kitchen", [21, 0.95, 6.1]),

    defineSlot("corridor-console-drawer", "corridor", [1.18, 0.5, -12.5], { kind: "storage", containerId: "corridor-console-drawer" }),
    defineSlot("archive-desk-left", "archive", [6.45, 0.98, -21.5]),
    defineSlot("archive-desk-center", "archive", [7.4, 0.98, -21.5]),
    defineSlot("archive-desk-right", "archive", [8.35, 0.98, -21.5]),
    defineSlot("archive-shelf-west", "archive", [2.65, 1.15, -18.8], { kind: "storage", containerId: "archive-shelf-west" }),
    defineSlot("archive-shelf-east", "archive", [10.9, 1.15, -21.5], { kind: "storage", containerId: "archive-shelf-east" }),
    defineSlot("archive-cabinet", "archive", [9.4, 1.02, -16.2], {
        kind: "storage",
        containerId: "archive-cabinet",
        containerPuzzle: "archiveCabinet",
        excludedItems: ["kitchenNote", "ritualBook"]
    }),

    defineSlot("guest-desk-left", "guestRoom", [-9.45, 0.9, -16]),
    defineSlot("guest-desk-right", "guestRoom", [-8.15, 0.9, -16]),
    defineSlot("guest-desk-drawer", "guestRoom", [-8.8, 0.46, -16], { kind: "storage", containerId: "guest-desk-drawer" }),
    defineSlot("guest-wardrobe", "guestRoom", [-10.98, 1.2, -16.3], { kind: "storage", containerId: "guest-wardrobe" }),

    defineSlot("storage-crate", "storage", [-4.7, 0.82, -20.5], { kind: "storage", containerId: "storage-crate" }),
    defineSlot("storage-locker", "storage", [-5.98, 1.2, -17.4], { kind: "storage", containerId: "storage-locker" }),
    defineSlot("storage-shelf", "storage", [-4.5, 0.86, -23], { kind: "storage", containerId: "storage-shelf" }),

    defineSlot("garage-workbench-left", "garage", [-7.25, 1.08, -29.5]),
    defineSlot("garage-workbench-center", "garage", [-6.7, 1.08, -29.5]),
    defineSlot("garage-workbench-right", "garage", [-6.15, 1.08, -29.5]),
    defineSlot("garage-toolbox", "garage", [5.8, 0.92, -31.5], { kind: "storage", containerId: "garage-toolbox" }),

    defineSlot("upper-hall-console-left", "upperHall", [2.25, 1.0, -4.5]),
    defineSlot("upper-hall-console-right", "upperHall", [3.55, 1.0, -4.5]),
    defineSlot("upper-hall-console-drawer", "upperHall", [2.9, 0.5, -4.5], { kind: "storage", containerId: "upperHall-console-drawer" }),
    defineSlot("nursery-bookshelf-low", "upperNursery", [-12.98, 0.72, -1.55], { kind: "storage", containerId: "nursery-bookshelf" }),
    defineSlot("nursery-bookshelf-high", "upperNursery", [-12.98, 1.86, -0.45], { kind: "storage", containerId: "nursery-bookshelf" }),
    defineSlot("nursery-crib", "upperNursery", [-9.5, 0.96, -3.5]),
    defineSlot("upper-suite-wardrobe-lower", "upperSuite", [12.93, 0.76, -5], { kind: "storage", containerId: "upperSuite-wardrobe" }),
    defineSlot("upper-suite-wardrobe-upper", "upperSuite", [12.93, 1.82, -5], { kind: "storage", containerId: "upperSuite-wardrobe" }),
    defineSlot("upper-suite-bed", "upperSuite", [9.5, 0.96, -9.5]),
    defineSlot("upper-bathroom-vanity", "upperBathroom", [6, 0.52, 5.8], { kind: "storage", containerId: "upperBathroom-vanity" }),
    defineSlot("upper-corridor-console-drawer", "upperCorridor", [-1.18, 0.5, -13], { kind: "storage", containerId: "upperCorridor-console-drawer" }),
    defineSlot("gallery-bookshelf", "portraitGallery", [3, 1.02, -18.8], {
        kind: "storage",
        containerId: "gallery-bookshelf",
        containerPuzzle: "libraryOrder",
        excludedItems: ["ritualBook"]
    }),
    defineSlot("gallery-table-left", "portraitGallery", [7.45, 0.96, -20.5]),
    defineSlot("gallery-table-center", "portraitGallery", [8.2, 0.96, -20.5]),
    defineSlot("gallery-table-right", "portraitGallery", [8.95, 0.96, -20.5]),
    defineSlot("linen-shelf-low", "linenRoom", [-4.5, 0.72, -23], { kind: "storage", containerId: "linen-shelf" }),
    defineSlot("linen-shelf-high", "linenRoom", [-4.5, 1.86, -23], { kind: "storage", containerId: "linen-shelf" }),
    defineSlot("linen-crate", "linenRoom", [-5.5, 0.76, -20.5], { kind: "storage", containerId: "linen-crate" }),

    defineSlot("attic-hall-table-left", "atticHall", [2.35, 0.9, -5]),
    defineSlot("attic-hall-table-right", "atticHall", [3.25, 0.9, -5]),
    defineSlot("attic-hall-table-drawer", "atticHall", [2.8, 0.46, -5], { kind: "storage", containerId: "atticHall-table-drawer" }),
    defineSlot("observatory-table-left", "observatory", [-8.85, 1.05, -9.5]),
    defineSlot("observatory-table-center", "observatory", [-8, 1.05, -9.5]),
    defineSlot("observatory-table-right", "observatory", [-7.15, 1.05, -9.5]),
    defineSlot("observatory-shelf", "observatory", [-12.98, 1.2, -9], { kind: "storage", containerId: "observatory-shelf" }),
    defineSlot("attic-bedroom-wardrobe-lower", "atticBedroom", [12.93, 0.76, -5], { kind: "storage", containerId: "atticBedroom-wardrobe" }),
    defineSlot("attic-bedroom-wardrobe-upper", "atticBedroom", [12.93, 1.82, -5], { kind: "storage", containerId: "atticBedroom-wardrobe" }),
    defineSlot("attic-bedroom-bed", "atticBedroom", [9.5, 0.96, -9]),
    defineSlot("third-bathroom-vanity", "thirdBathroom", [17, 0.5, 6], { kind: "storage", containerId: "thirdBathroom-vanity" })
];

const SLOT_BY_ID = new Map(PICKUP_SLOTS.map((slot) => [slot.id, slot]));
const PICKUP_BY_ID = new Map(PICKUPS.map((pickup) => [pickup.id, pickup]));
const LEGACY_STORAGE_CONTAINERS = {
    archiveCabinet: "archive-cabinet",
    libraryOrder: "gallery-bookshelf"
};

function createSeed() {
    const values = new Uint32Array(1);
    if (globalThis.crypto?.getRandomValues) {
        globalThis.crypto.getRandomValues(values);
        return values[0];
    }
    return (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
}

function seededRandom(seed) {
    let value = seed >>> 0;
    return () => {
        value += 0x6d2b79f5;
        let result = value;
        result = Math.imul(result ^ (result >>> 15), result | 1);
        result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
        return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
}

function shuffle(values, random) {
    const result = [...values];
    for (let index = result.length - 1; index > 0; index -= 1) {
        const other = Math.floor(random() * (index + 1));
        [result[index], result[other]] = [result[other], result[index]];
    }
    return result;
}

function worldPosition(slot) {
    return [slot.position[0], ROOMS[slot.room].baseY + slot.position[1], slot.position[2]];
}

function requirementsMet(slot, itemId) {
    const available = ITEM_REQUIREMENTS[itemId] || ALL_KEYS;
    return slot.requiredKeys.every((key) => available.includes(key));
}

function validSlotForItem(slot, itemId) {
    if (!slot || slot.room === "atticGallery" || slot.excludedItems.includes(itemId)) return false;
    if (itemId === "kitchenNote" && (slot.room === "archive" || slot.containerPuzzle === "archiveCabinet")) return false;
    return requirementsMet(slot, itemId);
}

function positionKey(position) {
    return position.map((value) => value.toFixed(3)).join(":");
}

export function createPickupLayout(seed = createSeed()) {
    const normalizedSeed = Number.isFinite(seed) ? seed >>> 0 : createSeed();
    const random = seededRandom(normalizedSeed);
    const keys = shuffle(KEY_IDS, random);
    const otherItems = shuffle(RANDOMIZED_PICKUP_IDS.filter((id) => !KEY_IDS.includes(id)), random);
    const orderedItems = [...keys, ...otherItems];
    const usedSlots = new Set();
    const pickups = {};
    let hiddenKeys = 0;

    orderedItems.forEach((id) => {
        let candidates = PICKUP_SLOTS.filter((slot) => !usedSlots.has(slot.id) && validSlotForItem(slot, id));
        const prefersStorage = KEY_IDS.includes(id) && hiddenKeys < 2;
        if (prefersStorage) {
            const storageCandidates = candidates.filter((slot) => slot.kind === "storage");
            if (storageCandidates.length) candidates = storageCandidates;
        }
        if (!candidates.length) throw new Error(`No valid pickup slot remains for ${id}.`);
        const slot = candidates[Math.floor(random() * candidates.length)];
        usedSlots.add(slot.id);
        if (KEY_IDS.includes(id) && slot.kind === "storage") hiddenKeys += 1;
        pickups[id] = {
            room: slot.room,
            position: worldPosition(slot),
            slotId: slot.id,
            containerId: slot.containerId,
            containerPuzzle: slot.containerPuzzle
        };
    });

    return {
        layoutVersion: PICKUP_LAYOUT_VERSION,
        seed: normalizedSeed,
        pickups
    };
}

export function createLegacyPickupLayout() {
    return {
        layoutVersion: PICKUP_LAYOUT_VERSION,
        seed: 0,
        pickups: Object.fromEntries(RANDOMIZED_PICKUP_IDS.map((id) => {
            const pickup = PICKUP_BY_ID.get(id);
            return [id, {
                room: pickup.room,
                position: [pickup.position[0], ROOMS[pickup.room].baseY + pickup.position[1], pickup.position[2]],
                slotId: `legacy-${id}`,
                containerId: LEGACY_STORAGE_CONTAINERS[pickup.container] || pickup.container || null,
                containerPuzzle: pickup.container || null
            }];
        }))
    };
}

export function normalizePickupLayout(value, fallbackSeed = createSeed()) {
    const seed = Number.isFinite(value?.seed) ? value.seed >>> 0 : fallbackSeed >>> 0;
    const source = value?.pickups;
    if (!source || typeof source !== "object") return createPickupLayout(seed);
    const usedSlots = new Set();
    const usedPositions = new Set();
    for (const id of RANDOMIZED_PICKUP_IDS) {
        const entry = source[id];
        const legacySlot = entry?.slotId === `legacy-${id}`;
        const slot = legacySlot ? null : entry && SLOT_BY_ID.get(entry.slotId);
        if (!entry || (!legacySlot && !slot) || usedSlots.has(entry.slotId)) return createPickupLayout(seed);
        if (!Array.isArray(entry.position) || entry.position.length !== 3 || !entry.position.every(Number.isFinite)) return createPickupLayout(seed);
        const legacyPickup = PICKUP_BY_ID.get(id);
        const expected = legacySlot
            ? [legacyPickup.position[0], ROOMS[legacyPickup.room].baseY + legacyPickup.position[1], legacyPickup.position[2]]
            : worldPosition(slot);
        if (entry.position.some((coordinate, index) => Math.abs(coordinate - expected[index]) > 0.001)) return createPickupLayout(seed);
        const expectedRoom = legacySlot ? PICKUP_BY_ID.get(id).room : slot.room;
        const expectedContainer = legacySlot ? LEGACY_STORAGE_CONTAINERS[PICKUP_BY_ID.get(id).container] || PICKUP_BY_ID.get(id).container || null : slot.containerId;
        const expectedPuzzle = legacySlot ? PICKUP_BY_ID.get(id).container || null : slot.containerPuzzle;
        if (entry.room !== expectedRoom || (entry.containerId || null) !== expectedContainer || (entry.containerPuzzle || null) !== expectedPuzzle) return createPickupLayout(seed);
        const key = positionKey(entry.position);
        if (usedPositions.has(key)) return createPickupLayout(seed);
        usedPositions.add(key);
        usedSlots.add(entry.slotId);
    }
    return {
        layoutVersion: PICKUP_LAYOUT_VERSION,
        seed,
        pickups: Object.fromEntries(RANDOMIZED_PICKUP_IDS.map((id) => [id, {
            room: source[id].room,
            position: [...source[id].position],
            slotId: source[id].slotId,
            containerId: source[id].containerId || null,
            containerPuzzle: source[id].containerPuzzle || null
        }]))
    };
}

export function resolvePickup(pickup, layout) {
    const placement = layout?.pickups?.[pickup.id];
    if (!placement) return { ...pickup, position: [...pickup.position], containerId: pickup.container || null };
    return {
        ...pickup,
        room: placement.room,
        position: [...placement.position],
        slotId: placement.slotId,
        containerId: placement.containerId,
        containerPuzzle: placement.containerPuzzle
    };
}

export function getPickupLocationName(id, layout) {
    const placement = layout?.pickups?.[id];
    if (!placement) return PICKUP_BY_ID.get(id)?.room ? ROOMS[PICKUP_BY_ID.get(id).room].name : "the house";
    return ROOMS[placement.room]?.name || "the house";
}

export function getContainerPuzzle(id, layout) {
    return layout?.pickups?.[id]?.containerPuzzle || PICKUP_BY_ID.get(id)?.container || null;
}

export function getRequiredPickupIds() {
    return [...RANDOMIZED_PICKUP_IDS];
}

export function getPickupSlot(id) {
    return SLOT_BY_ID.get(id) || null;
}

export const REQUIRED_COLLECTIBLE_IDS = Object.freeze({
    keys: Object.freeze([...KEY_IDS]),
    clues: Object.freeze([...CLUE_IDS]),
    books: Object.freeze([...BOOK_IDS])
});

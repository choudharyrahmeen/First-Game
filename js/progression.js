import { ROOMS } from "./room-data.js";
import { getPickupLocationName } from "./pickup-layout.js";

export const DAY_COUNT = 4;
export const DAY_ENCOUNTER_TIMES = [600, 300, 180, 120];
export const DAY_CHECKPOINT_ROOMS = ["foyer", "bedroom", "cellar", "archive"];
export const DAY_TITLES = [
    "THE FIRST LOCK",
    "BELOW THE HOUSE",
    "THE NORTH WING",
    "THE LAST KEY"
];
export const DAY_DESCRIPTIONS = [
    "Find the brass key somewhere in the house and unlock the Bedroom.",
    "Find the iron key and unlock the Cellar.",
    "Find the copper key, then the silver key, and unlock the Private Archive.",
    "Solve the archive cabinet, recover the rusted key, master the upper-floor seals, and escape through the front door."
];

export function normalizeDay(value) {
    return Number.isInteger(value) && value >= 1 && value <= DAY_COUNT ? value : 1;
}

export function getDayCheckpoint(day) {
    const room = DAY_CHECKPOINT_ROOMS[normalizeDay(day) - 1];
    return {
        position: [...ROOMS[room].checkpoint],
        yaw: 0,
        room
    };
}

export function getDayEncounterTime(day) {
    return DAY_ENCOUNTER_TIMES[normalizeDay(day) - 1];
}

export function getObjective({ day = 1, inventory = {}, unlockedDoors = [], puzzles = {}, pickupLayout = null }) {
    const unlocked = (id) => unlockedDoors.includes(id);
    const hasKey = (id) => inventory.keys?.includes(id);
    const location = (id) => getPickupLocationName(id, pickupLayout);
    const current = normalizeDay(day);
    if (current === 1) {
        if (!hasKey("brassKey")) return { id: "find-brass-key", text: `Day 1: Search for the brass key. Its last known location is ${location("brassKey")}.` };
        if (!unlocked("bedroomDoor")) return { id: "unlock-bedroom", text: "Day 1: Use the brass key to unlock the Bedroom." };
    } else if (current === 2) {
        if (!hasKey("ironKey")) return { id: "find-iron-key", text: `Day 2: Find the iron key. Its last known location is ${location("ironKey")}.` };
        if (!unlocked("cellarDoor")) return { id: "unlock-cellar", text: "Day 2: Use the iron key to unlock the Cellar." };
    } else if (current === 3) {
        if (!hasKey("copperKey")) return { id: "find-copper-key", text: `Day 3: Find the copper key. Its last known location is ${location("copperKey")}.` };
        if (!unlocked("kitchenDoor")) return { id: "unlock-kitchen", text: "Day 3: Use the copper key to unlock the Kitchen." };
        if (!hasKey("silverKey")) return { id: "find-silver-key", text: `Day 3: Find the silver key. Its last known location is ${location("silverKey")}.` };
        if (!unlocked("archiveDoor")) return { id: "unlock-archive", text: "Day 3: Use the silver key to unlock the Private Archive." };
    } else {
        if (!puzzles.archiveCabinet) return { id: "solve-archive-cabinet", text: "Day 4: Solve the archive cabinet. The kitchen note holds the code." };
        if (!hasKey("rustedKey")) return { id: "find-rusted-key", text: `Day 4: Recover the rusted front-door key. Its last known location is ${location("rustedKey")}.` };
        if (!inventory.books?.includes("ritualBook")) return { id: "find-ritual-book", text: `Day 4: Find the Ritual of the Third Floor. Its last known location is ${location("ritualBook")}.` };
        if (!puzzles.libraryOrder) return { id: "solve-library-order", text: "Day 4: Arrange the Portrait Gallery books ASH, ROOT, BELL." };
        if (!inventory.books?.includes("rainLedger")) return { id: "find-rain-ledger", text: `Day 4: Recover The Rain Ledger. Its last known location is ${location("rainLedger")}.` };
        if (!puzzles.observatorySymbols) return { id: "solve-observatory", text: "Day 4: Set the Observatory seal to MOON, EYE, THORN." };
        if ((inventory.books?.length || 0) < 5) return { id: "collect-books", text: `Day 4: Recover the five required books (${inventory.books?.length || 0} / 5).` };
        if (!unlocked("exitDoor")) return { id: "unlock-exit", text: "Day 4: Unlock the front door with the rusted key." };
        return { id: "escape", text: "Day 4: Escape through the open front door before it finds you again." };
    }
    return null;
}

export function getCatchRestartDay(day) {
    return normalizeDay(day) === DAY_COUNT ? 1 : normalizeDay(day);
}

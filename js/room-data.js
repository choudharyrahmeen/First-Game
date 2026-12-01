export const ROOMS = {
    foyer: {
        id: "foyer",
        name: "Foyer",
        minX: -4,
        maxX: 4,
        minZ: 2,
        maxZ: 10,
        checkpoint: [0, 1.65, 7],
        light: [0, 3.25, 6.2],
        lightColor: 0xffb066,
        lightIntensity: 9
    },
    hall: {
        id: "hall",
        name: "Main Hall",
        minX: -4,
        maxX: 4,
        minZ: -10,
        maxZ: 2,
        checkpoint: [0, 1.65, 0],
        light: [0, 3.25, -2],
        lightColor: 0xffc27a,
        lightIntensity: 8
    },
    study: {
        id: "study",
        name: "Study",
        minX: -14,
        maxX: -4,
        minZ: -6,
        maxZ: 2,
        checkpoint: [-8, 1.65, -2],
        light: [-9, 3.1, -1],
        lightColor: 0xffa45c,
        lightIntensity: 7
    },
    living: {
        id: "living",
        name: "Living Room",
        minX: 4,
        maxX: 14,
        minZ: -3,
        maxZ: 7,
        checkpoint: [8, 1.65, 3],
        light: [9, 3.2, 3],
        lightColor: 0xffb66e,
        lightIntensity: 6
    },
    bedroom: {
        id: "bedroom",
        name: "Bedroom",
        minX: 4,
        maxX: 14,
        minZ: -13,
        maxZ: -3,
        checkpoint: [8, 1.65, -6],
        light: [9, 3.1, -7],
        lightColor: 0xff9b62,
        lightIntensity: 5
    },
    cellar: {
        id: "cellar",
        name: "Cellar",
        minX: -14,
        maxX: -4,
        minZ: -14,
        maxZ: -6,
        checkpoint: [-8, -2.55, -8],
        light: [-9, 3.05, -9],
        lightColor: 0xff6b3d,
        lightIntensity: 4
    },
    kitchen: {
        id: "kitchen",
        name: "Kitchen & Dining Room",
        minX: 14,
        maxX: 26,
        minZ: -5,
        maxZ: 9,
        checkpoint: [18, 1.65, 3],
        light: [21, 3.2, 3],
        lightColor: 0xc7d3c2,
        lightIntensity: 6
    },
    corridor: {
        id: "corridor",
        name: "North Corridor",
        minX: -2,
        maxX: 2,
        minZ: -24,
        maxZ: -10,
        checkpoint: [0, 1.65, -13],
        light: [0, 3.25, -17],
        lightColor: 0xb7a17e,
        lightIntensity: 4.5
    },
    archive: {
        id: "archive",
        name: "Private Archive",
        minX: 2,
        maxX: 12,
        minZ: -24,
        maxZ: -15,
        checkpoint: [6, 1.65, -18],
        light: [7, 3.1, -20],
        lightColor: 0xd0a66d,
        lightIntensity: 5
    },
    guestRoom: {
        id: "guestRoom",
        name: "Guest Bedroom",
        minX: -12,
        maxX: -7,
        minZ: -24,
        maxZ: -15,
        checkpoint: [-9.5, 1.65, -18],
        light: [-9.5, 3.1, -20],
        lightColor: 0xaab7c7,
        lightIntensity: 4.5
    },
    storage: {
        id: "storage",
        name: "Storage Room",
        minX: -7,
        maxX: -2,
        minZ: -24,
        maxZ: -15,
        checkpoint: [-4.5, 1.65, -17],
        light: [-4.5, 3.05, -18],
        lightColor: 0xff8a4d,
        lightIntensity: 3.5
    },
    garage: {
        id: "garage",
        name: "Garage",
        minX: -8,
        maxX: 8,
        minZ: -34,
        maxZ: -24,
        checkpoint: [0, 1.65, -27],
        light: [-5, 3.3, -28],
        lightColor: 0xaebccc,
        lightIntensity: 5
    },
    upperHall: {
        id: "upperHall",
        name: "Second-Floor Grand Gallery",
        minX: -4,
        maxX: 4,
        minZ: -10,
        maxZ: 2,
        checkpoint: [0, 5.85, 0],
        light: [0, 3.1, -2],
        lightColor: 0xc7b18a,
        lightIntensity: 5.5,
        floor: 1,
        style: "gallery"
    },
    upperNursery: {
        id: "upperNursery",
        name: "Abandoned Nursery",
        minX: -14,
        maxX: -4,
        minZ: -6,
        maxZ: 2,
        checkpoint: [-8, 5.85, -2],
        light: [-9, 2.9, -1],
        lightColor: 0x9aa9b8,
        lightIntensity: 3.2,
        floor: 1,
        style: "nursery"
    },
    upperSuite: {
        id: "upperSuite",
        name: "Master Suite",
        minX: 4,
        maxX: 14,
        minZ: -13,
        maxZ: -3,
        checkpoint: [8, 5.85, -6],
        light: [9, 3, -7],
        lightColor: 0xb18b72,
        lightIntensity: 4,
        floor: 1,
        style: "suite"
    },
    upperBathroom: {
        id: "upperBathroom",
        name: "Marble Bathroom",
        minX: 4,
        maxX: 14,
        minZ: -3,
        maxZ: 7,
        checkpoint: [8, 5.85, 3],
        light: [9, 3, 3],
        lightColor: 0x9fb7bd,
        lightIntensity: 3.8,
        floor: 1,
        style: "bathroom"
    },
    upperCorridor: {
        id: "upperCorridor",
        name: "Portrait Corridor",
        minX: -2,
        maxX: 2,
        minZ: -24,
        maxZ: -10,
        checkpoint: [0, 5.85, -17],
        light: [0, 3.15, -17],
        lightColor: 0x8e776b,
        lightIntensity: 3.4,
        floor: 1,
        style: "gallery"
    },
    portraitGallery: {
        id: "portraitGallery",
        name: "Portrait Gallery",
        minX: 2,
        maxX: 12,
        minZ: -24,
        maxZ: -15,
        checkpoint: [6, 5.85, -18],
        light: [7, 3, -20],
        lightColor: 0xb99a71,
        lightIntensity: 3.6,
        floor: 1,
        style: "gallery"
    },
    linenRoom: {
        id: "linenRoom",
        name: "Linen Room",
        minX: -7,
        maxX: -2,
        minZ: -24,
        maxZ: -15,
        checkpoint: [-4.5, 5.85, -18],
        light: [-4.5, 3, -18],
        lightColor: 0x8795a1,
        lightIntensity: 2.8,
        floor: 1,
        style: "storage"
    },
    atticHall: {
        id: "atticHall",
        name: "Third-Floor Landing",
        minX: -4,
        maxX: 4,
        minZ: -10,
        maxZ: 2,
        checkpoint: [0, 10.05, 0],
        light: [0, 3.05, -2],
        lightColor: 0x8e8292,
        lightIntensity: 3.2,
        floor: 2,
        style: "attic"
    },
    observatory: {
        id: "observatory",
        name: "Sealed Observatory",
        minX: -14,
        maxX: -4,
        minZ: -14,
        maxZ: -6,
        checkpoint: [-8, 10.05, -9],
        light: [-8, 2.9, -9],
        lightColor: 0x8197b5,
        lightIntensity: 3,
        floor: 2,
        style: "observatory"
    },
    atticBedroom: {
        id: "atticBedroom",
        name: "Attic Bedroom",
        minX: 4,
        maxX: 14,
        minZ: -13,
        maxZ: -3,
        checkpoint: [8, 10.05, -7],
        light: [9, 2.9, -7],
        lightColor: 0x97796f,
        lightIntensity: 2.7,
        floor: 2,
        style: "attic"
    },
    thirdBathroom: {
        id: "thirdBathroom",
        name: "Collapsed Bathroom",
        minX: 14,
        maxX: 26,
        minZ: -5,
        maxZ: 9,
        checkpoint: [18, 10.05, 3],
        light: [20, 2.8, 3],
        lightColor: 0x78909a,
        lightIntensity: 2.3,
        floor: 2,
        style: "bathroom"
    },
    atticGallery: {
        id: "atticGallery",
        name: "Dust-Sealed Gallery",
        minX: -2,
        maxX: 2,
        minZ: -24,
        maxZ: -10,
        checkpoint: [0, 10.05, -18],
        light: [0, 2.9, -18],
        lightColor: 0x756c80,
        lightIntensity: 2.4,
        floor: 2,
        style: "attic"
    },
    frontYard: {
        id: "frontYard",
        name: "Front Yard",
        minX: -24,
        maxX: 24,
        minZ: 10,
        maxZ: 28,
        checkpoint: [0, 1.65, 13],
        light: [0, 3, 12],
        lightColor: 0x9fb6d4,
        lightIntensity: 12,
        outdoor: true
    },
    backYard: {
        id: "backYard",
        name: "Back Yard",
        minX: -24,
        maxX: 24,
        minZ: -41,
        maxZ: -34,
        checkpoint: [0, 1.65, -37],
        light: [0, 4, -36],
        lightColor: 0x9fb6d4,
        lightIntensity: 12,
        outdoor: true
    }
};

export const FLOOR_HEIGHT = 4.2;
export const ROOM_IDS = Object.keys(ROOMS);
export const INDOOR_ROOM_IDS = ROOM_IDS.filter((id) => !ROOMS[id].outdoor);
Object.values(ROOMS).forEach((room) => {
    room.floor = room.id === "cellar" ? -1 : room.floor || 0;
    room.baseY = room.outdoor ? 0 : room.floor * FLOOR_HEIGHT;
});

export function getFloorForY(y) {
    if (y < -0.6) return -1;
    if (y >= FLOOR_HEIGHT * 1.5) return 2;
    if (y >= FLOOR_HEIGHT * 0.5) return 1;
    return 0;
}

export function getFloorBaseY(floor) {
    return floor * FLOOR_HEIGHT;
}

export function getRoomEyeY(room) {
    return room.baseY + 1.65;
}


export const WALLS = [
    { id: "foyer-north", room: "foyer", axis: "x", fixed: 2, start: -4, end: 4, openings: [{ center: 0, width: 2.2, door: "hallDoor" }] },
    { id: "foyer-south", room: "foyer", axis: "x", fixed: 10, start: -4, end: 4, openings: [{ center: 0, width: 2.1, door: "exitDoor" }] },
    { id: "foyer-west", room: "foyer", axis: "z", fixed: -4, start: 2, end: 10 },
    { id: "foyer-east", room: "foyer", axis: "z", fixed: 4, start: 2, end: 10 },
    { id: "hall-west-south", room: "hall", axis: "z", fixed: -4, start: -6, end: 2, openings: [{ center: -2, width: 2.2, door: "studyDoor" }] },
    { id: "hall-west-north", room: "hall", axis: "z", fixed: -4, start: -10, end: -6, openings: [{ center: -8, width: 2.2, door: "cellarDoor" }] },
    { id: "hall-east-south", room: "hall", axis: "z", fixed: 4, start: -3, end: 2, openings: [{ center: 0, width: 2.2, door: "livingDoor" }] },
    { id: "hall-east-north", room: "hall", axis: "z", fixed: 4, start: -10, end: -3, openings: [{ center: -8, width: 2.2, door: "bedroomDoor" }] },
    { id: "hall-north", room: "hall", axis: "x", fixed: -10, start: -4, end: 4, openings: [{ center: 0, width: 2.2, door: "corridorDoor" }] },
    { id: "study-south", room: "study", axis: "x", fixed: 2, start: -14, end: -4 },
    { id: "study-north", room: "study", axis: "x", fixed: -6, start: -14, end: -4 },
    { id: "study-west", room: "study", axis: "z", fixed: -14, start: -6, end: 2 },
    { id: "cellar-east", room: "cellar", axis: "z", fixed: -4, start: -14, end: -10 },
    { id: "cellar-west", room: "cellar", axis: "z", fixed: -14, start: -14, end: -6 },
    { id: "cellar-south", room: "cellar", axis: "x", fixed: -14, start: -14, end: -4, openings: [{ center: -5, width: 1.7, door: "cellarPanel" }] },
    { id: "living-east", room: "living", axis: "z", fixed: 14, start: -3, end: 7, openings: [{ center: 2, width: 2.2, door: "kitchenDoor" }] },
    { id: "living-north", room: "living", axis: "x", fixed: -3, start: 4, end: 14 },
    { id: "bedroom-west", room: "bedroom", axis: "z", fixed: 4, start: -13, end: -10 },
    { id: "bedroom-east", room: "bedroom", axis: "z", fixed: 14, start: -13, end: -3 },
    { id: "bedroom-south", room: "bedroom", axis: "x", fixed: -13, start: 4, end: 14 },
    { id: "kitchen-east", room: "kitchen", axis: "z", fixed: 26, start: -5, end: 9 },
    { id: "kitchen-north", room: "kitchen", axis: "x", fixed: -5, start: 14, end: 26 },
    { id: "kitchen-south", room: "kitchen", axis: "x", fixed: 9, start: 14, end: 26 },
    { id: "corridor-south", room: "corridor", axis: "x", fixed: -24, start: -2, end: 2, openings: [{ center: 0, width: 2.2, door: "garageDoor" }] },
    { id: "corridor-west", room: "corridor", axis: "z", fixed: -2, start: -24, end: -10, openings: [{ center: -17, width: 2, door: "storageDoor" }] },
    { id: "corridor-east", room: "corridor", axis: "z", fixed: 2, start: -24, end: -10, openings: [{ center: -19, width: 2.2, door: "archiveDoor" }] },
    { id: "archive-east", room: "archive", axis: "z", fixed: 12, start: -24, end: -15 },
    { id: "archive-north", room: "archive", axis: "x", fixed: -24, start: 2, end: 12 },
    { id: "archive-south", room: "archive", axis: "x", fixed: -15, start: 2, end: 12 },
    { id: "guest-west", room: "guestRoom", axis: "z", fixed: -12, start: -24, end: -15 },
    { id: "guest-east", room: "guestRoom", axis: "z", fixed: -7, start: -24, end: -15, openings: [{ center: -21, width: 2, door: "guestRoomDoor" }] },
    { id: "guest-north", room: "guestRoom", axis: "x", fixed: -24, start: -12, end: -7 },
    { id: "guest-south", room: "guestRoom", axis: "x", fixed: -15, start: -12, end: -7 },
    { id: "storage-north", room: "storage", axis: "x", fixed: -24, start: -7, end: -2 },
    { id: "storage-south", room: "storage", axis: "x", fixed: -15, start: -7, end: -2 },
    { id: "garage-east", room: "garage", axis: "z", fixed: 8, start: -34, end: -24 },
    { id: "garage-west", room: "garage", axis: "z", fixed: -8, start: -34, end: -24 },
    { id: "garage-south", room: "garage", axis: "x", fixed: -34, start: -8, end: 8, openings: [{ center: 0, width: 2.4, door: "garageExit" }] },
    { id: "upperHall-south", room: "upperHall", axis: "x", fixed: 2, start: -4, end: 4 },
    { id: "upperHall-north", room: "upperHall", axis: "x", fixed: -10, start: -4, end: 4, openings: [{ center: 0, width: 2.2, door: "upperCorridorDoor" }] },
    { id: "upperHall-west", room: "upperHall", axis: "z", fixed: -4, start: -10, end: 2, openings: [{ center: -2, width: 2.2, door: "upperNurseryDoor" }] },
    { id: "upperHall-east", room: "upperHall", axis: "z", fixed: 4, start: -10, end: 2, openings: [{ center: -8, width: 2.2, door: "upperSuiteDoor" }, { center: 0, width: 2.2, door: "upperBathroomDoor" }] },
    { id: "upperNursery-south", room: "upperNursery", axis: "x", fixed: 2, start: -14, end: -4 },
    { id: "upperNursery-north", room: "upperNursery", axis: "x", fixed: -6, start: -14, end: -4 },
    { id: "upperNursery-west", room: "upperNursery", axis: "z", fixed: -14, start: -6, end: 2 },
    { id: "upperNursery-east", room: "upperNursery", axis: "z", fixed: -4, start: -6, end: 2, openings: [{ center: -2, width: 2.2, door: "upperNurseryDoor" }] },
    { id: "upperSuite-west", room: "upperSuite", axis: "z", fixed: 4, start: -13, end: -3, openings: [{ center: -8, width: 2.2, door: "upperSuiteDoor" }] },
    { id: "upperSuite-east", room: "upperSuite", axis: "z", fixed: 14, start: -13, end: -3 },
    { id: "upperSuite-north", room: "upperSuite", axis: "x", fixed: -13, start: 4, end: 14 },
    { id: "upperSuite-south", room: "upperSuite", axis: "x", fixed: -3, start: 4, end: 14 },
    { id: "upperBathroom-west", room: "upperBathroom", axis: "z", fixed: 4, start: -3, end: 7, openings: [{ center: 0, width: 2.2, door: "upperBathroomDoor" }] },
    { id: "upperBathroom-east", room: "upperBathroom", axis: "z", fixed: 14, start: -3, end: 7 },
    { id: "upperBathroom-north", room: "upperBathroom", axis: "x", fixed: -3, start: 4, end: 14 },
    { id: "upperBathroom-south", room: "upperBathroom", axis: "x", fixed: 7, start: 4, end: 14 },
    { id: "upperCorridor-south", room: "upperCorridor", axis: "x", fixed: -10, start: -2, end: 2, openings: [{ center: 0, width: 2.2, door: "upperCorridorDoor" }] },
    { id: "upperCorridor-west", room: "upperCorridor", axis: "z", fixed: -2, start: -24, end: -10, openings: [{ center: -17, width: 2, door: "linenDoor" }] },
    { id: "upperCorridor-east", room: "upperCorridor", axis: "z", fixed: 2, start: -24, end: -10, openings: [{ center: -19, width: 2.2, door: "galleryDoor" }] },
    { id: "upperCorridor-north", room: "upperCorridor", axis: "x", fixed: -24, start: -2, end: 2 },
    { id: "portraitGallery-west", room: "portraitGallery", axis: "z", fixed: 2, start: -24, end: -15, openings: [{ center: -19, width: 2.2, door: "galleryDoor" }] },
    { id: "portraitGallery-east", room: "portraitGallery", axis: "z", fixed: 12, start: -24, end: -15 },
    { id: "portraitGallery-north", room: "portraitGallery", axis: "x", fixed: -24, start: 2, end: 12 },
    { id: "portraitGallery-south", room: "portraitGallery", axis: "x", fixed: -15, start: 2, end: 12 },
    { id: "linenRoom-east", room: "linenRoom", axis: "z", fixed: -2, start: -24, end: -15, openings: [{ center: -17, width: 2, door: "linenDoor" }] },
    { id: "linenRoom-west", room: "linenRoom", axis: "z", fixed: -7, start: -24, end: -15 },
    { id: "linenRoom-north", room: "linenRoom", axis: "x", fixed: -24, start: -7, end: -2 },
    { id: "linenRoom-south", room: "linenRoom", axis: "x", fixed: -15, start: -7, end: -2 },
    { id: "atticHall-south", room: "atticHall", axis: "x", fixed: 2, start: -4, end: 4 },
    { id: "atticHall-north", room: "atticHall", axis: "x", fixed: -10, start: -4, end: 4, openings: [{ center: 0, width: 2.2, door: "atticGalleryDoor" }] },
    { id: "atticHall-west", room: "atticHall", axis: "z", fixed: -4, start: -10, end: 2, openings: [{ center: -9, width: 2.2, door: "observatoryDoor" }] },
    { id: "atticHall-east", room: "atticHall", axis: "z", fixed: 4, start: -10, end: 2, openings: [{ center: -8, width: 2.2, door: "atticBedroomDoor" }, { center: 0, width: 2.2, door: "thirdBathroomDoor" }] },
    { id: "observatory-east", room: "observatory", axis: "z", fixed: -4, start: -14, end: -6, openings: [{ center: -9, width: 2.2, door: "observatoryDoor" }] },
    { id: "observatory-west", room: "observatory", axis: "z", fixed: -14, start: -14, end: -6 },
    { id: "observatory-north", room: "observatory", axis: "x", fixed: -14, start: -14, end: -4 },
    { id: "observatory-south", room: "observatory", axis: "x", fixed: -6, start: -14, end: -4 },
    { id: "atticBedroom-west", room: "atticBedroom", axis: "z", fixed: 4, start: -13, end: -3, openings: [{ center: -8, width: 2.2, door: "atticBedroomDoor" }] },
    { id: "atticBedroom-east", room: "atticBedroom", axis: "z", fixed: 14, start: -13, end: -3 },
    { id: "atticBedroom-north", room: "atticBedroom", axis: "x", fixed: -13, start: 4, end: 14 },
    { id: "atticBedroom-south", room: "atticBedroom", axis: "x", fixed: -3, start: 4, end: 14 },
    { id: "thirdBathroom-west", room: "thirdBathroom", axis: "z", fixed: 14, start: -5, end: 9, openings: [{ center: 3, width: 2.2, door: "thirdBathroomDoor" }] },
    { id: "thirdBathroom-east", room: "thirdBathroom", axis: "z", fixed: 26, start: -5, end: 9 },
    { id: "thirdBathroom-north", room: "thirdBathroom", axis: "x", fixed: -5, start: 14, end: 26 },
    { id: "thirdBathroom-south", room: "thirdBathroom", axis: "x", fixed: 9, start: 14, end: 26 },
    { id: "atticGallery-south", room: "atticGallery", axis: "x", fixed: -10, start: -2, end: 2, openings: [{ center: 0, width: 2.2, door: "atticGalleryDoor" }] },
    { id: "atticGallery-west", room: "atticGallery", axis: "z", fixed: -2, start: -24, end: -10 },
    { id: "atticGallery-east", room: "atticGallery", axis: "z", fixed: 2, start: -24, end: -10 },
    { id: "atticGallery-north", room: "atticGallery", axis: "x", fixed: -24, start: -2, end: 2 },
    { id: "front-yard-west", room: "frontYard", axis: "z", fixed: -24, start: 10, end: 28, outdoor: true },
    { id: "front-yard-east", room: "frontYard", axis: "z", fixed: 24, start: 10, end: 28, outdoor: true },
    { id: "front-yard-north", room: "frontYard", axis: "x", fixed: 28, start: -24, end: 24, outdoor: true },
    { id: "back-yard-west", room: "backYard", axis: "z", fixed: -24, start: -41, end: -34, outdoor: true },
    { id: "back-yard-east", room: "backYard", axis: "z", fixed: 24, start: -41, end: -34, outdoor: true },
    { id: "back-yard-north", room: "backYard", axis: "x", fixed: -41, start: -24, end: 24, outdoor: true }
];

export const DOORS = [
    { id: "hallDoor", name: "Hall Door", room: "foyer", axis: "x", fixed: 2, center: 0, width: 2.2, required: null, initialOpen: true },
    { id: "exitDoor", name: "Front Door", room: "foyer", axis: "x", fixed: 10, center: 0, width: 2.1, required: "rustedKey", initialOpen: false },
    { id: "studyDoor", name: "Study Door", room: "hall", axis: "z", fixed: -4, center: -2, width: 2.2, required: null, initialOpen: false },
    { id: "livingDoor", name: "Living Room Door", room: "hall", axis: "z", fixed: 4, center: 0, width: 2.2, required: null, initialOpen: false },
    { id: "bedroomDoor", name: "Bedroom Door", room: "hall", axis: "z", fixed: 4, center: -8, width: 2.2, required: "brassKey", initialOpen: false },
    { id: "cellarDoor", name: "Cellar Door", room: "hall", axis: "z", fixed: -4, center: -8, width: 2.2, required: "ironKey", initialOpen: false },
    { id: "kitchenDoor", name: "Kitchen Door", room: "living", axis: "z", fixed: 14, center: 2, width: 2.2, required: "copperKey", initialOpen: false },
    { id: "corridorDoor", name: "North Corridor Door", room: "hall", axis: "x", fixed: -10, center: 0, width: 2.2, required: null, initialOpen: false },
    { id: "archiveDoor", name: "Archive Door", room: "corridor", axis: "z", fixed: 2, center: -19, width: 2.2, required: "silverKey", initialOpen: false },
    { id: "guestRoomDoor", name: "Guest Bedroom Door", room: "storage", axis: "z", fixed: -7, center: -21, width: 2, required: null, initialOpen: false },
    { id: "storageDoor", name: "Storage Door", room: "corridor", axis: "z", fixed: -2, center: -17, width: 2, required: null, initialOpen: false },
    { id: "cellarPanel", name: "Cellar Panel", room: "cellar", axis: "x", fixed: -14, center: -5, width: 1.7, required: null, initialOpen: false, hidden: true },
    { id: "garageDoor", name: "Garage Door", room: "corridor", axis: "x", fixed: -24, center: 0, width: 2.2, required: null, initialOpen: false },
    { id: "garageExit", name: "Garage Exit", room: "garage", axis: "x", fixed: -34, center: 0, width: 2.4, required: null, initialOpen: false },
    { id: "upperCorridorDoor", name: "Portrait Corridor Door", room: "upperHall", axis: "x", fixed: -10, center: 0, width: 2.2, required: null, initialOpen: false },
    { id: "upperNurseryDoor", name: "Nursery Door", room: "upperHall", axis: "z", fixed: -4, center: -2, width: 2.2, required: null, initialOpen: false },
    { id: "upperSuiteDoor", name: "Master Suite Door", room: "upperHall", axis: "z", fixed: 4, center: -8, width: 2.2, required: null, initialOpen: false },
    { id: "upperBathroomDoor", name: "Bathroom Door", room: "upperHall", axis: "z", fixed: 4, center: 0, width: 2.2, required: null, initialOpen: false },
    { id: "galleryDoor", name: "Portrait Gallery Door", room: "upperCorridor", axis: "z", fixed: 2, center: -19, width: 2.2, required: null, initialOpen: false },
    { id: "linenDoor", name: "Linen Room Door", room: "upperCorridor", axis: "z", fixed: -2, center: -17, width: 2, required: null, initialOpen: false },
    { id: "atticGalleryDoor", name: "Sealed Gallery Door", room: "atticHall", axis: "x", fixed: -10, center: 0, width: 2.2, required: null, initialOpen: false, puzzle: "observatorySymbols", hidden: true },
    { id: "observatoryDoor", name: "Observatory Door", room: "atticHall", axis: "z", fixed: -4, center: -9, width: 2.2, required: null, initialOpen: false },
    { id: "atticBedroomDoor", name: "Attic Bedroom Door", room: "atticHall", axis: "z", fixed: 4, center: -8, width: 2.2, required: null, initialOpen: false },
    { id: "thirdBathroomDoor", name: "Third-Floor Bathroom Door", room: "atticHall", axis: "z", fixed: 4, center: 0, width: 2.2, required: null, initialOpen: false }
];

export const DOOR_IDS = DOORS.map((door) => door.id);

export const FURNITURE = [
    { id: "foyer-console", room: "foyer", x: 2.8, z: 8.7, w: 2.4, d: 0.7, h: 0.9 },
    { id: "hall-bench", room: "hall", x: 2.9, z: 0, w: 0.7, d: 2.4, h: 0.65 },
    { id: "study-desk", room: "study", x: -10, z: -3.8, w: 3.2, d: 1.4, h: 0.85 },
    { id: "study-bookshelf", room: "study", x: -13.35, z: -1, w: 0.65, d: 3, h: 2.6 },
    { id: "living-sofa", room: "living", x: 10, z: 4.8, w: 3.4, d: 1.1, h: 1 },
    { id: "living-table", room: "living", x: 9, z: 1.8, w: 2.2, d: 1.2, h: 0.55 },
    { id: "living-fireplace", room: "living", x: 13.35, z: 1, w: 0.75, d: 2.5, h: 2.1 },
    { id: "bedroom-bed", room: "bedroom", x: 10.5, z: -10.5, w: 3, d: 4, h: 0.8 },
    { id: "bedroom-wardrobe", room: "bedroom", x: 13.3, z: -5, w: 0.8, d: 2.2, h: 2.4 },
    { id: "bedroom-nightstand", room: "bedroom", x: 7, z: -9.5, w: 1, d: 1, h: 0.75 },
    { id: "cellar-crate-large", room: "cellar", x: -11.5, z: -11.5, w: 2, d: 2, h: 1.3 },
    { id: "cellar-crate-small", room: "cellar", x: -12.7, z: -8.3, w: 1.4, d: 1.4, h: 1 },
    { id: "cellar-shelf", room: "cellar", x: -13.35, z: -12, w: 0.65, d: 3, h: 2.5 },
    { id: "kitchen-counter", room: "kitchen", x: 24.9, z: 2, w: 1.1, d: 9.2, h: 0.95 },
    { id: "kitchen-island", room: "kitchen", x: 19, z: 1.2, w: 4.2, d: 1.4, h: 0.95 },
    { id: "kitchen-dining-table", room: "kitchen", x: 20, z: 6.1, w: 3.4, d: 2, h: 0.82 },
    { id: "kitchen-pantry", room: "kitchen", x: 15, z: -3.9, w: 1.2, d: 1.6, h: 2.5 },
    { id: "corridor-console", room: "corridor", x: 1.45, z: -12.5, w: 0.65, d: 2.2, h: 0.85 },
    { id: "archive-desk", room: "archive", x: 7.4, z: -21.5, w: 3.4, d: 1.4, h: 0.85 },
    { id: "archive-shelf-west", room: "archive", x: 3, z: -18.8, w: 0.7, d: 4.2, h: 2.7 },
    { id: "archive-shelf-east", room: "archive", x: 11.25, z: -21.5, w: 0.7, d: 4.2, h: 2.7 },
    { id: "archive-cabinet", room: "archive", x: 9.4, z: -16.2, w: 1.7, d: 0.85, h: 1.55, cabinet: "archiveCabinet" },
    { id: "guest-bed", room: "guestRoom", x: -9.6, z: -22, w: 3.1, d: 3.6, h: 0.8 },
    { id: "guest-wardrobe", room: "guestRoom", x: -11.35, z: -16.3, w: 0.8, d: 2, h: 2.4 },
    { id: "guest-desk", room: "guestRoom", x: -8.8, z: -16, w: 2.3, d: 1, h: 0.8 },
    { id: "storage-crate", room: "storage", x: -4.7, z: -20.5, w: 2.4, d: 2.2, h: 1.5 },
    { id: "storage-locker", room: "storage", x: -6.35, z: -17.4, w: 0.8, d: 2.4, h: 2.5 },
    { id: "storage-shelf", room: "storage", x: -4.5, z: -23, w: 3.4, d: 0.7, h: 2.5 },
    { id: "garage-workbench", room: "garage", x: -6.7, z: -29.5, w: 1.1, d: 4.2, h: 0.95 },
    { id: "garage-toolbox", room: "garage", x: 5.8, z: -31.5, w: 2.6, d: 1.1, h: 1.4 },
    { id: "garage-car", room: "garage", x: 0, z: -29, w: 3.2, d: 6.4, h: 1.35, kind: "car" },
    { id: "upperHall-console", room: "upperHall", x: 2.9, z: -4.5, w: 2.4, d: 0.65, h: 0.9 },
    { id: "upperHall-bench", room: "upperHall", x: -2.8, z: -5, w: 0.65, d: 2.2, h: 0.65 },
    { id: "nursery-crib", room: "upperNursery", x: -9.5, z: -3.5, w: 2.2, d: 3.2, h: 0.85, kind: "bed" },
    { id: "nursery-bookshelf", room: "upperNursery", x: -13.35, z: -1, w: 0.65, d: 3, h: 2.4, kind: "bookshelf" },
    { id: "upperSuite-bed", room: "upperSuite", x: 9.5, z: -9.5, w: 3.4, d: 4.2, h: 0.8, kind: "bed" },
    { id: "upperSuite-wardrobe", room: "upperSuite", x: 13.3, z: -5, w: 0.9, d: 2.4, h: 2.5, kind: "wardrobe" },
    { id: "upperBathroom-tub", room: "upperBathroom", x: 11.5, z: 4.5, w: 3.2, d: 1.6, h: 0.8, kind: "tub" },
    { id: "upperBathroom-vanity", room: "upperBathroom", x: 6, z: 5.8, w: 2.6, d: 0.8, h: 0.9 },
    { id: "upperCorridor-console", room: "upperCorridor", x: -1.45, z: -13, w: 0.6, d: 2.2, h: 0.85 },
    { id: "gallery-bookshelf", room: "portraitGallery", x: 3, z: -18.8, w: 0.7, d: 4.2, h: 2.7, kind: "bookshelf" },
    { id: "gallery-table", room: "portraitGallery", x: 8.2, z: -20.5, w: 2.6, d: 1.2, h: 0.8 },
    { id: "linen-shelf", room: "linenRoom", x: -4.5, z: -23, w: 3.4, d: 0.7, h: 2.5, kind: "bookshelf" },
    { id: "linen-crate", room: "linenRoom", x: -5.5, z: -20.5, w: 1.8, d: 1.8, h: 1.3 },
    { id: "atticHall-table", room: "atticHall", x: 2.8, z: -5, w: 1.8, d: 0.8, h: 0.8 },
    { id: "observatory-table", room: "observatory", x: -8, z: -9.5, w: 3, d: 1.4, h: 0.9 },
    { id: "observatory-shelf", room: "observatory", x: -13.35, z: -9, w: 0.65, d: 3, h: 2.5, kind: "bookshelf" },
    { id: "atticBedroom-bed", room: "atticBedroom", x: 9.5, z: -9, w: 3, d: 4, h: 0.8, kind: "bed" },
    { id: "atticBedroom-wardrobe", room: "atticBedroom", x: 13.3, z: -5, w: 0.9, d: 2.2, h: 2.4, kind: "wardrobe" },
    { id: "thirdBathroom-tub", room: "thirdBathroom", x: 23, z: 4, w: 3.4, d: 1.7, h: 0.8, kind: "tub" },
    { id: "thirdBathroom-vanity", room: "thirdBathroom", x: 17, z: 6, w: 2.8, d: 0.8, h: 0.85 },
    { id: "atticGallery-console", room: "atticGallery", x: -1.4, z: -19, w: 0.65, d: 2.4, h: 0.85 },
    { id: "yard-tree-1", room: "frontYard", x: -19, z: 18, w: 0.7, d: 0.7, h: 7, kind: "tree" },
    { id: "yard-tree-2", room: "frontYard", x: 18, z: 22, w: 0.8, d: 0.8, h: 8, kind: "tree" },
    { id: "yard-tree-3", room: "backYard", x: -18, z: -38, w: 0.8, d: 0.8, h: 8, kind: "tree" },
    { id: "yard-tree-4", room: "backYard", x: 17, z: -39, w: 0.7, d: 0.7, h: 7, kind: "tree" }
];

export const PICKUPS = [
    {
        id: "brassKey",
        type: "key",
        item: "brassKey",
        room: "study",
        position: [-10, 1.02, -3.55],
        title: "Brass Key",
        description: "A small brass key. The tag reads BEDROOM."
    },
    {
        id: "studyNote",
        type: "clue",
        item: "studyNote",
        room: "study",
        position: [-9.1, 0.96, -3.7],
        title: "Torn Note — Study",
        description: "It only watches when the light finds it. Keep the beam moving, and do not let it hear you run."
    },
    {
        id: "batteryHall",
        type: "battery",
        item: "battery",
        room: "hall",
        position: [2.9, 0.82, 1.1],
        title: "Spare Battery",
        description: "An old battery with enough charge left."
    },
    {
        id: "ironKey",
        type: "key",
        item: "ironKey",
        room: "bedroom",
        position: [7, 0.92, -9.5],
        title: "Iron Key",
        description: "A heavy iron key marked CELLAR."
    },
    {
        id: "bedroomNote",
        type: "clue",
        item: "bedroomNote",
        room: "bedroom",
        position: [10.5, 0.94, -9.2],
        title: "Torn Note — Bedroom",
        description: "The iron key opens the cellar. Below the house, the walls are thinner. Listen for a panel that shifts when the pipes knock."
    },
    {
        id: "copperKey",
        type: "key",
        item: "copperKey",
        room: "living",
        position: [9.35, 0.7, 1.8],
        title: "Copper Key",
        description: "A copper key with a stamped kettle on its bow. It opens the kitchen."
    },
    {
        id: "silverKey",
        type: "key",
        item: "silverKey",
        room: "guestRoom",
        position: [-8.8, 0.87, -16],
        title: "Silver Key",
        description: "A bright silver key. The private archive is marked on its paper tag."
    },
    {
        id: "rustedKey",
        type: "key",
        item: "rustedKey",
        room: "archive",
        position: [9.4, 1.04, -16.05],
        container: "archiveCabinet",
        title: "Rusted Key",
        description: "The front-door key. It was hidden behind the archive cabinet's false back."
    },
    {
        id: "cellarNote",
        type: "clue",
        item: "cellarNote",
        room: "cellar",
        position: [-12.7, 1.16, -8.3],
        title: "Torn Note — Cellar",
        description: "I locked it inside with the last key. If you are reading this, the house has already let you in."
    },
    {
        id: "kitchenNote",
        type: "clue",
        item: "kitchenNote",
        room: "kitchen",
        position: [21.2, 1.53, 1.2],
        title: "Torn Note — Kitchen",
        description: "Mother only trusted the archive to Samuel. He hid the last key in the cabinet and chose three digits from the old kitchen clock: the hour it screamed, then the minute.\n\nThe clock stopped at 3:17 in October. Three digits. No more."
    },
    {
        id: "archiveNote",
        type: "clue",
        item: "archiveNote",
        room: "archive",
        position: [6.4, 0.98, -21.45],
        title: "Torn Note — Archive",
        description: "Five locks. Five names. Brass, iron, copper, silver, and finally the rusted key to the front door.\n\nThe cabinet code was written in the kitchen. Do not trust the voices that offer it to you."
    },
    {
        id: "monsterBook",
        type: "book",
        item: "monsterBook",
        room: "living",
        position: [8.1, 0.72, 1.8],
        title: "Monster Behaviour",
        description: "FIELD NOTES — SOUND AND LIGHT\n\nIt follows running footsteps and investigates quiet creaks, doors, and dropped objects. Walking makes less noise; crouching makes less still. Darkness reduces its sight range, but a flashlight beam can expose you from much farther away.\n\nWhen it loses you, it searches your last known position. Stay still, break line of sight, and listen for its breathing before moving."
    },
    {
        id: "houseSecretsBook",
        type: "book",
        item: "houseSecretsBook",
        room: "study",
        position: [-11.25, 0.96, -3.7],
        title: "House Secrets",
        description: "A SURVEY OF THE OLD HOUSE\n\nThe bedroom, cellar, kitchen, and private archive have separate locks. Every new night rearranges the keys, notes, and books among the house's furniture. Search desks, drawers, cabinets, shelves, and storage rooms; even empty containers can be opened and checked.\n\nA loose panel in the cellar's south wall leads into storage. The north corridor connects the archive, guest bedroom, storage, and garage. Wardrobes, the space beneath the bed, and the garage car can conceal you, but a searching creature may check them."
    },
    {
        id: "survivalBook",
        type: "book",
        item: "survivalBook",
        room: "hall",
        position: [2.9, 0.82, -0.7],
        title: "Survival Strategy",
        description: "SURVIVAL NOTES — FOUR NIGHTS\n\nCrouch to move quietly and lower your silhouette. Turn off the flashlight in dark corners. Do not sprint unless you have a route away.\n\nUse E near a wardrobe, beneath the bed, or inside the garage car to hide. Press Q to drop a spare battery, but remember that the impact can draw it toward you. Hiding works best before the creature sees you enter. If it is already searching nearby, remain quiet and be ready to leave.\n\nYou have three lives. Being caught restarts Days 1–3 at that day's checkpoint. Being caught on Day 4 resets the entire run. Five books and the mansion's two upper-floor seals are required before the front door will release."
    },
    {
        id: "ritualBook",
        type: "book",
        item: "ritualBook",
        room: "upperNursery",
        position: [-9.5, 0.94, -3.5],
        title: "Ritual of the Third Floor",
        description: "A CHILD'S HAND, COPYING AN OLDER RITUAL\n\nThe observatory seal accepts three signs in order: the MOON that watches, the EYE that remembers, then the THORN that closes the wound.\n\nThe portrait gallery hides its ledger behind books arranged ASH, ROOT, BELL. The rain outside is not weather; it is the house rehearsing a name.\n\nRead the symbols slowly. The house listens for mistakes."
    },
    {
        id: "rainLedger",
        type: "book",
        item: "rainLedger",
        room: "portraitGallery",
        position: [8.2, 0.96, -20.5],
        container: "libraryOrder",
        title: "The Rain Ledger",
        description: "THE HOUSEHOLD ACCOUNTS, 1896–1911\n\nEvery storm was recorded by candlelight. The final entry reads: 'Three lives were lent to the house. The fourth night returned them all.'\n\nThe ledger maps the service stair from the main hall to the second floor, and the narrow stair from the gallery landing to the attic. Both remain usable.\n\nDo not mistake a scripted appearance for the creature's true position. After the vision fades, follow footsteps and doors, not the shape you remember."
    },
    {
        id: "batteryAttic",
        type: "battery",
        item: "battery",
        room: "atticBedroom",
        position: [9.5, 0.92, -9],
        title: "Spare Battery",
        description: "A dry battery beneath the attic bed."
    },
    {
        id: "batteryLiving",
        type: "battery",
        item: "battery",
        room: "living",
        position: [9, 0.72, 1.8],
        title: "Spare Battery",
        description: "A sealed battery tucked beneath the coffee table."
    },
    {
        id: "batteryKitchen",
        type: "battery",
        item: "battery",
        room: "kitchen",
        position: [20, 0.98, 1.2],
        title: "Spare Battery",
        description: "A battery left in the kitchen island drawer."
    },
    {
        id: "batteryArchive",
        type: "battery",
        item: "battery",
        room: "archive",
        position: [10.6, 1.7, -21.5],
        title: "Spare Battery",
        description: "A preserved battery among the archive files."
    },
    {
        id: "batteryGarage",
        type: "battery",
        item: "battery",
        room: "garage",
        position: [-6.1, 1.08, -29.5],
        title: "Spare Battery",
        description: "A battery on the garage workbench."
    }
];

export const PICKUP_IDS = PICKUPS.map((pickup) => pickup.id);
export const KEY_IDS = ["brassKey", "ironKey", "copperKey", "silverKey", "rustedKey"];
export const CLUE_IDS = ["studyNote", "bedroomNote", "cellarNote", "kitchenNote", "archiveNote"];
export const BOOK_IDS = ["monsterBook", "houseSecretsBook", "survivalBook", "ritualBook", "rainLedger"];

export const OBJECTIVE_IDS = [
    "find-brass-key",
    "unlock-bedroom",
    "find-iron-key",
    "unlock-cellar",
    "find-copper-key",
    "unlock-kitchen",
    "find-silver-key",
    "unlock-archive",
    "find-rusted-key",
    "solve-archive-cabinet",
    "find-ritual-book",
    "solve-library-order",
    "find-rain-ledger",
    "solve-observatory",
    "collect-books",
    "unlock-exit",
    "escape"
];

export const CABINETS = [
    { id: "archiveCabinet", name: "Archive Cabinet", room: "archive", position: [9.4, 1.1, -16.2], code: "317", contains: "rustedKey" }
];

export const PUZZLES = [
    { id: "archiveCabinet", name: "Archive Cabinet", type: "code", room: "archive", position: [9.4, 1.1, -16.2], code: "317", prompt: "Three digits. The kitchen clock remembers.", contains: "rustedKey" },
    { id: "libraryOrder", name: "Portrait Gallery Bookshelf", type: "sequence", room: "portraitGallery", position: [3, 0.95, -18.8], options: ["ASH", "ROOT", "BELL", "MOTH"], answer: ["ASH", "ROOT", "BELL"], prompt: "Three volumes must be returned to their marks.", contains: "rainLedger" },
    { id: "observatorySymbols", name: "Observatory Seal", type: "sequence", room: "observatory", position: [-8, 1.05, -9.5], options: ["MOON", "EYE", "THORN", "HAND"], answer: ["MOON", "EYE", "THORN"], prompt: "The three brass sigils turn around the central plate." }
];
export const PUZZLE_IDS = PUZZLES.map((puzzle) => puzzle.id);

export const STAIRS = [
    { id: "mainStairUp", name: "Grand Staircase", room: "hall", position: [2.7, 1.65, -2], targetRoom: "upperHall", targetPosition: [2.7, 5.85, -5.22], targetYaw: Math.PI, label: "Ascend the grand staircase" },
    { id: "mainStairDown", name: "Grand Staircase", room: "upperHall", position: [2.7, 5.85, -5.22], targetRoom: "hall", targetPosition: [2.7, 1.65, -2], targetYaw: 0, label: "Descend to the main hall" },
    { id: "atticStairUp", name: "Narrow Attic Stair", room: "upperHall", position: [2.7, 5.85, -6], targetRoom: "atticHall", targetPosition: [2.7, 10.05, -9.22], targetYaw: Math.PI, label: "Climb to the third floor" },
    { id: "atticStairDown", name: "Narrow Attic Stair", room: "atticHall", position: [2.7, 10.05, -9.22], targetRoom: "upperHall", targetPosition: [2.7, 5.85, -6], targetYaw: 0, label: "Descend to the second floor" },
    { id: "cellarStairDown", name: "Cellar Stair", room: "hall", position: [-2.7, 1.65, -4.78], targetRoom: "cellar", targetPosition: [-2.7, -2.55, -8], targetYaw: 0, label: "Descend into the cellar" },
    { id: "cellarStairUp", name: "Cellar Stair", room: "cellar", position: [-2.7, -2.55, -8], targetRoom: "hall", targetPosition: [-2.7, 1.65, -4.78], targetYaw: Math.PI, label: "Climb back to the main hall" }
];
export const STAIR_IDS = STAIRS.map((stair) => stair.id);


export const HIDING_SPOTS = [
    { id: "bedroomWardrobe", name: "Bedroom Wardrobe", room: "bedroom", position: [12.55, 1.45, -5], returnPosition: [12.15, 1.65, -5], yaw: Math.PI / 2 },
    { id: "underBed", name: "Under the Bed", room: "bedroom", position: [10.5, 0.82, -10.5], returnPosition: [8.4, 1.65, -10.5], yaw: -Math.PI / 2 },
    { id: "guestWardrobe", name: "Guest Wardrobe", room: "guestRoom", position: [-10.65, 1.45, -16.3], returnPosition: [-10.25, 1.65, -16.3], yaw: -Math.PI / 2 },
    { id: "storageLocker", name: "Storage Locker", room: "storage", position: [-6, 1.4, -17.4], returnPosition: [-5.65, 1.65, -17.4], yaw: Math.PI / 2 },
    { id: "garageCar", name: "Inside the Car", room: "garage", position: [0, 0.92, -29], returnPosition: [2.25, 1.65, -29], yaw: -Math.PI / 2 },
    { id: "upperSuiteWardrobe", name: "Master Suite Wardrobe", room: "upperSuite", position: [12.55, 5.65, -5], returnPosition: [12.15, 5.85, -5], yaw: Math.PI / 2 },
    { id: "atticWardrobe", name: "Attic Wardrobe", room: "atticBedroom", position: [12.55, 10.25, -5], returnPosition: [12.15, 10.05, -5], yaw: Math.PI / 2 }
];

export const NAV_NODES = {
    foyer: [0, 7],
    foyerDoor: [0, 3],
    hallSouth: [0, 1],
    hallCenter: [0, -2],
    hallNorth: [0, -8],
    studyDoor: [-3, -2],
    studyCenter: [-8, -2],
    studyNorth: [-8, -4.8],
    livingDoor: [3, 0],
    livingCenter: [7, 2.8],
    bedroomDoor: [3, -8],
    bedroomCenter: [8, -7],
    bedroomSide: [8, -11],
    cellarDoor: [-3, -8],
    kitchenDoor: [15, 2],
    kitchenCenter: [18, 3],
    kitchenBack: [23, 5],
    corridorDoor: [0, -8.8],
    corridorCenter: [0, -17],
    corridorNorth: [0, -22],
    archiveDoor: [3, -19],
    archiveCenter: [6, -18],
    archiveDesk: [7, -19.8],
    archiveCabinet: [9.4, -17.6],
    guestDoor: [-7, -21],
    guestCenter: [-9.5, -18.5],
    guestSide: [-7.9, -18.5],
    storageDoor: [-3, -17],
    storageCenter: [-4.5, -17],
    storageBack: [-5, -22],
    garageDoor: [0, -22.8],
    garageCenter: [0, -26],
    garageSide: [3, -31],
    garageExit: [0, -32.8],
    frontYardDoor: [0, 11.5],
    frontYardCenter: [0, 18],
    backYardDoor: [0, -35.2],
    backYardCenter: [0, -39],
    mainStair: [2.7, -2, 1.65],
    upperMainLanding: [2.7, -5.22, 5.85],
    upperHallCenter: [0, 0, 5.85],
    upperNurseryDoor: [-3, -2, 5.85],
    upperNurseryCenter: [-8, -2, 5.85],
    upperSuiteDoor: [3, -8, 5.85],
    upperSuiteCenter: [8, -7, 5.85],
    upperBathroomDoor: [3, 0, 5.85],
    upperBathroomCenter: [8, 3, 5.85],
    upperCorridorDoor: [0, -8.8, 5.85],
    upperCorridorCenter: [0, -17, 5.85],
    galleryDoor: [3, -19, 5.85],
    galleryCenter: [6, -18, 5.85],
    galleryShelf: [4.2, -18.8, 5.85],
    linenDoor: [-3, -17, 5.85],
    linenCenter: [-4.5, -18, 5.85],
    atticStair: [2.7, -6, 5.85],
    atticLanding: [2.7, -9.22, 10.05],
    atticHallCenter: [0, 0, 10.05],
    observatoryDoor: [-3, -9, 10.05],
    observatoryCenter: [-8, -9, 10.05],
    atticBedroomDoor: [3, -8, 10.05],
    atticBedroomCenter: [8, -7, 10.05],
    thirdBathroomDoor: [3, 0, 10.05],
    thirdBathroomCenter: [18, 3, 10.05],
    atticGalleryDoor: [0, -8.8, 10.05],
    atticGalleryCenter: [0, -18, 10.05],
    cellarStair: [-2.7, -4.78, 1.65],
    cellarLanding: [-2.7, -8, -2.55],
    cellarCenter: [-8, -8, -2.55],
    cellarBack: [-8, -12, -2.55],
    cellarPanel: [-5, -12.8, -2.55]
};

export const NAV_EDGES = [
    ["foyer", "foyerDoor"],
    ["foyerDoor", "hallSouth", "hallDoor"],
    ["hallSouth", "hallCenter"],
    ["hallCenter", "hallNorth"],
    ["hallCenter", "studyDoor", "studyDoor"],
    ["studyDoor", "studyCenter"],
    ["studyCenter", "studyNorth"],
    ["hallSouth", "livingDoor", "livingDoor"],
    ["livingDoor", "livingCenter"],
    ["hallNorth", "bedroomDoor", "bedroomDoor"],
    ["bedroomDoor", "bedroomCenter"],
    ["bedroomCenter", "bedroomSide"],
    ["hallNorth", "cellarDoor", "cellarDoor"],
    ["cellarDoor", "cellarCenter"],
    ["cellarCenter", "cellarBack"],
    ["cellarBack", "cellarPanel", "cellarPanel"],
    ["cellarPanel", "storageBack"],
    ["storageBack", "storageCenter"],
    ["storageCenter", "storageDoor", "storageDoor"],
    ["livingCenter", "kitchenDoor", "kitchenDoor"],
    ["kitchenDoor", "kitchenCenter"],
    ["kitchenCenter", "kitchenBack"],
    ["hallNorth", "corridorDoor", "corridorDoor"],
    ["corridorDoor", "corridorCenter"],
    ["corridorCenter", "archiveDoor", "archiveDoor"],
    ["archiveDoor", "archiveCenter"],
    ["archiveCenter", "archiveDesk"],
    ["archiveDesk", "archiveCabinet"],
    ["storageCenter", "guestDoor", "guestRoomDoor"],
    ["guestDoor", "guestCenter"],
    ["guestCenter", "guestSide"],
    ["corridorCenter", "storageDoor", "storageDoor"],
    ["corridorCenter", "corridorNorth"],
    ["corridorNorth", "garageDoor", "garageDoor"],
    ["garageDoor", "garageCenter"],
    ["garageCenter", "garageSide"],
    ["garageSide", "garageExit", "garageExit"],
    ["garageExit", "backYardDoor"],
    ["backYardDoor", "backYardCenter"],
    ["foyerDoor", "frontYardDoor", "exitDoor"],
    ["frontYardDoor", "frontYardCenter"],
    ["hallCenter", "mainStair"],
    ["mainStair", "upperMainLanding", "mainStairUp"],
    ["upperMainLanding", "upperHallCenter"],
    ["upperHallCenter", "upperNurseryDoor", "upperNurseryDoor"],
    ["upperNurseryDoor", "upperNurseryCenter"],
    ["upperHallCenter", "upperSuiteDoor", "upperSuiteDoor"],
    ["upperSuiteDoor", "upperSuiteCenter"],
    ["upperHallCenter", "upperBathroomDoor", "upperBathroomDoor"],
    ["upperBathroomDoor", "upperBathroomCenter"],
    ["upperHallCenter", "upperCorridorDoor", "upperCorridorDoor"],
    ["upperCorridorDoor", "upperCorridorCenter"],
    ["upperCorridorCenter", "galleryDoor", "galleryDoor"],
    ["galleryDoor", "galleryCenter"],
    ["galleryCenter", "galleryShelf"],
    ["upperCorridorCenter", "linenDoor", "linenDoor"],
    ["linenDoor", "linenCenter"],
    ["upperHallCenter", "atticStair"],
    ["atticStair", "atticLanding", "atticStairUp"],
    ["atticLanding", "atticHallCenter"],
    ["atticHallCenter", "observatoryDoor", "observatoryDoor"],
    ["observatoryDoor", "observatoryCenter"],
    ["atticHallCenter", "atticBedroomDoor", "atticBedroomDoor"],
    ["atticBedroomDoor", "atticBedroomCenter"],
    ["atticHallCenter", "thirdBathroomDoor", "thirdBathroomDoor"],
    ["thirdBathroomDoor", "thirdBathroomCenter"],
    ["atticHallCenter", "atticGalleryDoor", "atticGalleryDoor"],
    ["atticGalleryDoor", "atticGalleryCenter"],
    ["upperHallCenter", "upperMainLanding", "mainStairDown"],
    ["atticHallCenter", "atticLanding", "atticStairDown"],
    ["hallNorth", "cellarStair"],
    ["cellarStair", "cellarLanding", "cellarStairDown"],
    ["cellarLanding", "cellarCenter"],
    ["cellarCenter", "cellarLanding", "cellarStairUp"]
];

export const ENEMY_STATES = ["idle", "patrol", "suspicious", "investigate", "detect", "chase", "attack", "lost", "search", "return"];

export function createDoorStates() {
    return Object.fromEntries(DOORS.map((door) => [door.id, {
        unlocked: !door.required && !door.puzzle,
        open: door.initialOpen === true
    }]));
}

export function getRoomAt(x, z, y = 1.65) {
    const floor = getFloorForY(y);
    return ROOM_IDS.find((id) => {
        const room = ROOMS[id];
        return room.floor === floor
            && x >= room.minX && x <= room.maxX
            && z >= room.minZ && z <= room.maxZ;
    }) || null;
}

export function distanceToRoom(x, z, room, y = 1.65) {
    const dx = Math.max(room.minX - x, 0, x - room.maxX);
    const dz = Math.max(room.minZ - z, 0, z - room.maxZ);
    const dy = y - getRoomEyeY(room);
    return Math.hypot(dx, dz, dy);
}

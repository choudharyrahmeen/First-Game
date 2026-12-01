export const STORAGE_CONTAINERS = [
    { id: "foyer-console-drawer", name: "Foyer Console Drawer", room: "foyer", type: "drawer", position: [2.8, 0.58, 9.08], size: [1.9, 0.34, 0.08], motion: "slide", travel: [0, 0, 0.52], sound: "drawer" },
    { id: "study-desk-drawer", name: "Study Desk Drawer", room: "study", type: "drawer", position: [-9.05, 0.5, -3.08], size: [0.72, 0.44, 0.08], motion: "slide", travel: [0, 0, 0.48], sound: "drawer" },
    { id: "study-bookshelf", name: "Study Bookshelf Cabinet", room: "study", type: "cabinet", position: [-12.98, 1.25, -1], size: [0.08, 2.1, 2.55], motion: "swing", hinge: -1, sound: "cabinet" },
    { id: "bedroom-nightstand-drawer", name: "Nightstand Drawer", room: "bedroom", type: "drawer", position: [7, 0.5, -8.98], size: [0.82, 0.38, 0.08], motion: "slide", travel: [0, 0, 0.42], sound: "drawer" },
    { id: "bedroom-wardrobe", name: "Bedroom Wardrobe", room: "bedroom", type: "wardrobe", position: [12.88, 1.2, -5], size: [0.08, 2.1, 1.95], motion: "swing", hinge: -1, sound: "cabinet" },
    { id: "cellar-crate-large", name: "Large Cellar Crate", room: "cellar", type: "crate", position: [-11.5, 1.3, -11.5], size: [1.9, 0.12, 1.9], motion: "lift", travel: [0, 0.55, -0.18], sound: "wood" },
    { id: "cellar-crate-small", name: "Small Cellar Crate", room: "cellar", type: "crate", position: [-12.7, 1, -8.3], size: [1.3, 0.12, 1.3], motion: "lift", travel: [0, 0.45, -0.15], sound: "wood" },
    { id: "cellar-shelf", name: "Cellar Shelf Cabinet", room: "cellar", type: "cabinet", position: [-12.98, 1.25, -12], size: [0.08, 2.1, 2.55], motion: "swing", hinge: -1, sound: "cabinet" },
    { id: "kitchen-counter-0", name: "Kitchen Counter Drawer 1", room: "kitchen", type: "drawer", position: [24.32, 0.52, -1.6], size: [0.08, 0.72, 1.55], motion: "slide", travel: [-0.5, 0, 0], sound: "drawer" },
    { id: "kitchen-counter-1", name: "Kitchen Counter Drawer 2", room: "kitchen", type: "drawer", position: [24.32, 0.52, 0.2], size: [0.08, 0.72, 1.55], motion: "slide", travel: [-0.5, 0, 0], sound: "drawer" },
    { id: "kitchen-counter-2", name: "Kitchen Counter Drawer 3", room: "kitchen", type: "drawer", position: [24.32, 0.52, 2], size: [0.08, 0.72, 1.55], motion: "slide", travel: [-0.5, 0, 0], sound: "drawer" },
    { id: "kitchen-counter-3", name: "Kitchen Counter Drawer 4", room: "kitchen", type: "drawer", position: [24.32, 0.52, 3.8], size: [0.08, 0.72, 1.55], motion: "slide", travel: [-0.5, 0, 0], sound: "drawer" },
    { id: "kitchen-counter-4", name: "Kitchen Counter Drawer 5", room: "kitchen", type: "drawer", position: [24.32, 0.52, 5.6], size: [0.08, 0.72, 1.55], motion: "slide", travel: [-0.5, 0, 0], sound: "drawer" },
    { id: "kitchen-island-drawer", name: "Kitchen Island Drawer", room: "kitchen", type: "drawer", position: [19, 0.5, 0.48], size: [1.5, 0.42, 0.08], motion: "slide", travel: [0, 0, 0.46], sound: "drawer" },
    { id: "kitchen-pantry", name: "Kitchen Pantry", room: "kitchen", type: "cabinet", position: [15, 1.2, -3.08], size: [1.02, 2.05, 0.08], motion: "swing", hinge: -1, sound: "cabinet" },
    { id: "corridor-console-drawer", name: "Corridor Console Drawer", room: "corridor", type: "drawer", position: [1.1, 0.5, -12.5], size: [0.08, 0.5, 1.85], motion: "slide", travel: [-0.44, 0, 0], sound: "drawer" },
    { id: "archive-shelf-west", name: "West Archive Shelf", room: "archive", type: "cabinet", position: [2.62, 1.3, -18.8], size: [0.08, 2.25, 3.8], motion: "swing", hinge: -1, sound: "cabinet" },
    { id: "archive-shelf-east", name: "East Archive Shelf", room: "archive", type: "cabinet", position: [10.88, 1.3, -21.5], size: [0.08, 2.25, 3.8], motion: "swing", hinge: 1, sound: "cabinet" },
    { id: "archive-cabinet", name: "Archive Cabinet", room: "archive", type: "cabinet", position: [9.4, 0.95, -16.66], size: [1.52, 1.35, 0.08], motion: "swing", hinge: -1, sound: "cabinet", puzzle: "archiveCabinet" },
    { id: "guest-desk-drawer", name: "Guest Desk Drawer", room: "guestRoom", type: "drawer", position: [-8.8, 0.46, -15.48], size: [0.9, 0.36, 0.08], motion: "slide", travel: [0, 0, 0.42], sound: "drawer" },
    { id: "guest-wardrobe", name: "Guest Wardrobe", room: "guestRoom", type: "wardrobe", position: [-10.93, 1.2, -16.3], size: [0.08, 2.1, 1.75], motion: "swing", hinge: 1, sound: "cabinet" },
    { id: "storage-crate", name: "Storage Crate", room: "storage", type: "crate", position: [-4.7, 1.5, -20.5], size: [2.25, 0.12, 2.05], motion: "lift", travel: [0, 0.58, -0.2], sound: "wood" },
    { id: "storage-locker", name: "Storage Locker", room: "storage", type: "locker", position: [-5.93, 1.25, -17.4], size: [0.08, 2.15, 2.05], motion: "swing", hinge: 1, sound: "metal" },
    { id: "storage-shelf", name: "Storage Shelf Cabinet", room: "storage", type: "cabinet", position: [-4.5, 1.25, -22.62], size: [3.05, 2.1, 0.08], motion: "swing", hinge: -1, sound: "cabinet" },
    { id: "garage-toolbox", name: "Garage Toolbox", room: "garage", type: "crate", position: [5.8, 1.4, -31.5], size: [2.45, 0.12, 1.0], motion: "lift", travel: [0, 0.42, -0.16], sound: "metal" },
    { id: "upperHall-console-drawer", name: "Gallery Console Drawer", room: "upperHall", type: "drawer", position: [2.9, 0.5, -4.16], size: [2.0, 0.36, 0.08], motion: "slide", travel: [0, 0, 0.44], sound: "drawer" },
    { id: "nursery-bookshelf", name: "Nursery Bookshelf Cabinet", room: "upperNursery", type: "cabinet", position: [-12.98, 1.2, -1], size: [0.08, 2.0, 2.55], motion: "swing", hinge: -1, sound: "cabinet" },
    { id: "upperSuite-wardrobe", name: "Master Suite Wardrobe", room: "upperSuite", type: "wardrobe", position: [12.83, 1.25, -5], size: [0.08, 2.2, 2.1], motion: "swing", hinge: -1, sound: "cabinet" },
    { id: "upperBathroom-vanity", name: "Bathroom Vanity Drawer", room: "upperBathroom", type: "drawer", position: [6, 0.52, 6.22], size: [2.3, 0.4, 0.08], motion: "slide", travel: [0, 0, 0.42], sound: "drawer" },
    { id: "upperCorridor-console-drawer", name: "Portrait Corridor Console Drawer", room: "upperCorridor", type: "drawer", position: [-1.1, 0.5, -13], size: [0.08, 0.5, 1.85], motion: "slide", travel: [0.44, 0, 0], sound: "drawer" },
    { id: "gallery-bookshelf", name: "Portrait Gallery Bookshelf", room: "portraitGallery", type: "cabinet", position: [2.62, 1.3, -18.8], size: [0.08, 2.25, 3.8], motion: "swing", hinge: -1, sound: "cabinet", puzzle: "libraryOrder" },
    { id: "linen-shelf", name: "Linen Shelf Cabinet", room: "linenRoom", type: "cabinet", position: [-4.5, 1.25, -22.62], size: [3.05, 2.1, 0.08], motion: "swing", hinge: -1, sound: "cabinet" },
    { id: "linen-crate", name: "Linen Room Crate", room: "linenRoom", type: "crate", position: [-5.5, 1.3, -20.5], size: [1.65, 0.12, 1.65], motion: "lift", travel: [0, 0.48, -0.16], sound: "wood" },
    { id: "atticHall-table-drawer", name: "Attic Table Drawer", room: "atticHall", type: "drawer", position: [2.8, 0.46, -4.58], size: [1.3, 0.34, 0.08], motion: "slide", travel: [0, 0, 0.4], sound: "drawer" },
    { id: "observatory-shelf", name: "Observatory Shelf Cabinet", room: "observatory", type: "cabinet", position: [-12.98, 1.25, -9], size: [0.08, 2.05, 2.55], motion: "swing", hinge: -1, sound: "cabinet" },
    { id: "atticBedroom-wardrobe", name: "Attic Wardrobe", room: "atticBedroom", type: "wardrobe", position: [12.83, 1.2, -5], size: [0.08, 2.1, 1.95], motion: "swing", hinge: -1, sound: "cabinet" },
    { id: "thirdBathroom-vanity", name: "Collapsed Bathroom Vanity", room: "thirdBathroom", type: "drawer", position: [17, 0.5, 6.42], size: [2.45, 0.38, 0.08], motion: "slide", travel: [0, 0, 0.4], sound: "drawer" }
];

export const STORAGE_CONTAINER_IDS = STORAGE_CONTAINERS.map((container) => container.id);
const STORAGE_BY_ID = new Map(STORAGE_CONTAINERS.map((container) => [container.id, container]));
const FURNITURE_PREFIXES = [
    ["foyer-console-drawer", "foyer-console"],
    ["study-desk-drawer", "study-desk"],
    ["bedroom-nightstand-drawer", "bedroom-nightstand"],
    ["kitchen-counter-", "kitchen-counter"],
    ["kitchen-island-drawer", "kitchen-island"],
    ["corridor-console-drawer", "corridor-console"],
    ["guest-desk-drawer", "guest-desk"],
    ["upperHall-console-drawer", "upperHall-console"],
    ["upperCorridor-console-drawer", "upperCorridor-console"],
    ["atticHall-table-drawer", "atticHall-table"]
];

export function getStorageContainer(id) {
    return STORAGE_BY_ID.get(id) || null;
}

export function getStorageFurnitureId(containerId) {
    const prefix = FURNITURE_PREFIXES.find(([id]) => containerId.startsWith(id));
    return prefix ? prefix[1] : containerId;
}

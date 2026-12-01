import * as THREE from "../vendor/three.module.js";

const MATERIALS = {
    wall: { texture: "wallpaper", color: 0xb0aa9c, roughness: 0.96 },
    floor: { texture: "floor", color: 0x9a8874, roughness: 0.92 },
    marble: { texture: "marble", color: 0xc9c4b8, roughness: 0.28, metalness: 0.08 },
    ceiling: { texture: "ceiling", color: 0x8e8980, roughness: 1 },
    wood: { texture: "wood", color: 0xa28a70, roughness: 0.88 },
    darkWood: { texture: "wood", color: 0x5f5147, roughness: 0.94 },
    metal: { texture: "metal", color: 0x918a80, roughness: 0.72, metalness: 0.45 },
    fabric: { texture: "fabric", color: 0x777065, roughness: 1 },
    paper: { texture: "paper", color: 0xe0d5bd, roughness: 1 },
    glass: { texture: "glass", color: 0x718493, roughness: 0.32, metalness: 0.08, transparent: true, opacity: 0.48, emissive: 0x101a24, emissiveIntensity: 0.35 },
    black: { color: 0x101012, roughness: 0.9 },
    bone: { color: 0xa79d89, roughness: 0.85 },
    red: { color: 0x571317, roughness: 0.82 },
    ground: { color: 0x53655b, roughness: 0.3, metalness: 0.28 },
    leaf: { color: 0x31483a, roughness: 1 }
};

function seededRandom(seed) {
    let value = seed >>> 0;
    return () => {
        value = (value * 1664525 + 1013904223) >>> 0;
        return value / 4294967296;
    };
}

function addGrime(ctx, size, seed, count = 90) {
    const random = seededRandom(seed);
    for (let index = 0; index < count; index += 1) {
        const x = random() * size;
        const y = random() * size;
        const radius = 3 + random() * size * 0.09;
        const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
        gradient.addColorStop(0, `rgba(12, 9, 7, ${0.03 + random() * 0.11})`);
        gradient.addColorStop(1, "rgba(12, 9, 7, 0)");
        ctx.fillStyle = gradient;
        ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
}

function paintWallpaper(ctx, size) {
    ctx.fillStyle = "#5d5c53";
    ctx.fillRect(0, 0, size, size);
    for (let x = 0; x < size; x += 32) {
        ctx.fillStyle = x % 64 === 0 ? "#66645a" : "#55544d";
        ctx.fillRect(x, 0, 16, size);
        ctx.fillStyle = "rgba(20, 17, 14, 0.2)";
        ctx.fillRect(x + 16, 0, 2, size);
    }
    const random = seededRandom(41);
    for (let index = 0; index < 24; index += 1) {
        const x = random() * size;
        const y = random() * size;
        ctx.strokeStyle = `rgba(25, 20, 17, ${0.08 + random() * 0.12})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + random() * 18 - 9, y + 12 + random() * 28);
        ctx.lineTo(x + random() * 22 - 11, y + 30 + random() * 34);
        ctx.stroke();
    }
    addGrime(ctx, size, 73, 120);
}

function paintWood(ctx, size) {
    ctx.fillStyle = "#4a3729";
    ctx.fillRect(0, 0, size, size);
    const plank = size / 6;
    const random = seededRandom(92);
    for (let row = 0; row < 6; row += 1) {
        const y = row * plank;
        ctx.fillStyle = row % 2 ? "#513c2c" : "#594231";
        ctx.fillRect(0, y, size, plank - 2);
        ctx.fillStyle = "rgba(10, 7, 5, 0.55)";
        ctx.fillRect(0, y + plank - 2, size, 2);
        for (let line = 0; line < 12; line += 1) {
            ctx.strokeStyle = `rgba(24, 15, 10, ${0.08 + random() * 0.15})`;
            ctx.beginPath();
            const lineY = y + random() * plank;
            ctx.moveTo(0, lineY);
            ctx.bezierCurveTo(size * 0.3, lineY + random() * 5, size * 0.7, lineY - random() * 5, size, lineY);
            ctx.stroke();
        }
        ctx.fillStyle = "rgba(10, 8, 7, 0.65)";
        ctx.beginPath();
        ctx.arc(size * 0.12, y + 7, 1.4, 0, Math.PI * 2);
        ctx.arc(size * 0.88, y + plank - 8, 1.4, 0, Math.PI * 2);
        ctx.fill();
    }
    addGrime(ctx, size, 18, 80);
}

function paintFloor(ctx, size) {
    paintWood(ctx, size);
    const random = seededRandom(113);
    ctx.fillStyle = "rgba(8, 7, 6, 0.15)";
    for (let index = 0; index < 30; index += 1) {
        ctx.fillRect(random() * size, random() * size, 8 + random() * 40, 1 + random() * 3);
    }
}

function paintMarble(ctx, size) {
    const gradient = ctx.createLinearGradient(0, 0, size, size);
    gradient.addColorStop(0, "#a9a69e");
    gradient.addColorStop(0.45, "#d0ccc1");
    gradient.addColorStop(1, "#8f8d87");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
    const random = seededRandom(317);
    for (let index = 0; index < 18; index += 1) {
        let x = random() * size;
        let y = random() * size;
        ctx.strokeStyle = `rgba(55, 52, 49, ${0.08 + random() * 0.14})`;
        ctx.lineWidth = 0.6 + random() * 1.4;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let segment = 0; segment < 7; segment += 1) {
            x += random() * 46 - 18;
            y += random() * 38 - 12;
            ctx.lineTo(x, y);
        }
        ctx.stroke();
    }
    addGrime(ctx, size, 20, 80);
}

function paintCeiling(ctx, size) {
    ctx.fillStyle = "#77746b";
    ctx.fillRect(0, 0, size, size);
    const random = seededRandom(19);
    for (let index = 0; index < 14; index += 1) {
        let x = random() * size;
        let y = random() * size;
        ctx.strokeStyle = "rgba(34, 29, 24, 0.25)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let segment = 0; segment < 5; segment += 1) {
            x += random() * 20 - 10;
            y += random() * 20;
            ctx.lineTo(x, y);
        }
        ctx.stroke();
    }
    addGrime(ctx, size, 66, 150);
}

function paintMetal(ctx, size) {
    const gradient = ctx.createLinearGradient(0, 0, size, size);
    gradient.addColorStop(0, "#5e605d");
    gradient.addColorStop(0.5, "#373b3b");
    gradient.addColorStop(1, "#68645b");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
    const random = seededRandom(121);
    for (let index = 0; index < 120; index += 1) {
        ctx.fillStyle = `rgba(111, 55, 30, ${0.05 + random() * 0.25})`;
        ctx.beginPath();
        ctx.arc(random() * size, random() * size, 1 + random() * 7, 0, Math.PI * 2);
        ctx.fill();
    }
}

function paintFabric(ctx, size) {
    ctx.fillStyle = "#57534b";
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = "rgba(210, 200, 180, 0.07)";
    ctx.lineWidth = 1;
    for (let index = 0; index < size; index += 4) {
        ctx.beginPath();
        ctx.moveTo(index, 0);
        ctx.lineTo(index, size);
        ctx.moveTo(0, index);
        ctx.lineTo(size, index);
        ctx.stroke();
    }
    addGrime(ctx, size, 221, 70);
}

function paintPaper(ctx, size) {
    ctx.fillStyle = "#c9bea4";
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = "rgba(57, 48, 38, 0.28)";
    for (let y = 28; y < size - 20; y += 22) {
        ctx.beginPath();
        ctx.moveTo(18, y);
        ctx.lineTo(size - 18, y + randomLine(y));
        ctx.stroke();
    }
    addGrime(ctx, size, 308, 36);
}

function randomLine(seed) {
    return Math.sin(seed * 0.17) * 2;
}

function paintGlass(ctx, size) {
    const gradient = ctx.createLinearGradient(0, 0, 0, size);
    gradient.addColorStop(0, "#334452");
    gradient.addColorStop(0.55, "#1c2932");
    gradient.addColorStop(1, "#10171c");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
    const random = seededRandom(88);
    for (let index = 0; index < 70; index += 1) {
        ctx.strokeStyle = `rgba(155, 164, 161, ${0.02 + random() * 0.08})`;
        ctx.beginPath();
        const x = random() * size;
        ctx.moveTo(x, random() * size);
        ctx.lineTo(x + random() * 8 - 4, random() * size);
        ctx.stroke();
    }
    addGrime(ctx, size, 202, 100);
}

const PAINTERS = {
    wallpaper: paintWallpaper,
    floor: paintFloor,
    marble: paintMarble,
    ceiling: paintCeiling,
    wood: paintWood,
    metal: paintMetal,
    fabric: paintFabric,
    paper: paintPaper,
    glass: paintGlass
};

export class AssetLoader {
    constructor({ quality = "medium", onProgress = null, warmTexture = null } = {}) {
        this.size = quality === "high" ? 512 : 256;
        this.onProgress = onProgress;
        this.warmTexture = warmTexture;
        this.materialPromises = new Map();
        this.materials = new Map();
        this.textures = new Map();
        this.texturePromises = new Map();
        this.bumpTextures = new Map();
        this.bumpTexturePromises = new Map();
        this.loadedTextures = 0;
        this.totalTextures = 0;
        this.manager = new THREE.LoadingManager();
        this.manager.onProgress = (_url, loaded, total) => {
            this.onProgress?.(loaded, total);
        };
        this.textureLoader = new THREE.TextureLoader(this.manager);
        this.prewarmStarted = false;
        this.prewarmHandle = null;
        this.prewarmGate = null;
        this.disposed = false;
    }

    prewarm(keys = Object.keys(MATERIALS)) {
        if (this.prewarmStarted || this.disposed) return;
        this.prewarmStarted = true;
        const queue = [...keys];
        const schedule = (callback) => {
            if (this.disposed) return;
            if (typeof globalThis.requestIdleCallback === "function") {
                this.prewarmHandle = globalThis.requestIdleCallback(callback, { timeout: 1600 });
            } else {
                this.prewarmHandle = setTimeout(callback, 140);
            }
        };
        const step = () => {
            this.prewarmHandle = null;
            if (this.disposed) return;
            if (this.prewarmGate && !this.prewarmGate()) {
                schedule(step);
                return;
            }
            const key = queue.shift();
            if (!key) return;
            this.getMaterial(key)
                .catch(() => {})
                .finally(() => schedule(step));
        };
        schedule(step);
    }

    getMaterial(key) {
        if (this.materialPromises.has(key)) return this.materialPromises.get(key);
        const definition = MATERIALS[key] || MATERIALS.black;
        const promise = (async () => {
            const bumpScale = {
                wallpaper: 0.024,
                floor: 0.045,
                ceiling: 0.032,
                wood: 0.038,
                metal: 0.018,
                fabric: 0.028,
                paper: 0.012
            }[definition.texture] || 0;
            let map = null;
            let bumpMap = null;
            if (definition.texture) {
                map = await this.getTexture(definition.texture);
                if (bumpScale > 0) bumpMap = await this.getBumpTexture(definition.texture);
            }
            const material = new THREE.MeshStandardMaterial({
                color: definition.color ?? 0xffffff,
                map,
                bumpMap,
                bumpScale,
                roughness: definition.roughness ?? 0.9,
                metalness: definition.metalness ?? 0,
                transparent: definition.transparent ?? false,
                opacity: definition.opacity ?? 1,
                emissive: definition.emissive ?? 0x000000,
                emissiveIntensity: definition.emissiveIntensity ?? 0
            });
            material.userData.shared = true;
            this.materials.set(key, material);
            return material;
        })();
        this.materialPromises.set(key, promise);
        return promise;
    }

    getTexture(key) {
        if (this.texturePromises.has(key)) return this.texturePromises.get(key);
        this.totalTextures += 1;
        const promise = (async () => {
            const canvas = document.createElement("canvas");
            canvas.width = this.size;
            canvas.height = this.size;
            const context = canvas.getContext("2d");
            PAINTERS[key]?.(context, this.size);
            let texture;
            try {
                texture = await this.textureLoader.loadAsync(canvas.toDataURL("image/png"));
            } catch {
                texture = new THREE.CanvasTexture(canvas);
            }
            texture.colorSpace = THREE.SRGBColorSpace;
            texture.wrapS = THREE.RepeatWrapping;
            texture.wrapT = THREE.RepeatWrapping;
            texture.anisotropy = 4;
            texture.userData.shared = true;
            this.uploadTexture(texture);
            this.textures.set(key, texture);
            this.loadedTextures += 1;
            this.onProgress?.(this.loadedTextures, this.totalTextures);
            return texture;
        })();
        this.texturePromises.set(key, promise);
        return promise;
    }

    getBumpTexture(key) {
        if (this.bumpTexturePromises.has(key)) return this.bumpTexturePromises.get(key);
        const promise = this.getTexture(key).then((texture) => {
            const bumpTexture = texture.clone();
            bumpTexture.colorSpace = THREE.NoColorSpace;
            bumpTexture.needsUpdate = true;
            bumpTexture.userData.shared = true;
            this.uploadTexture(bumpTexture);
            this.bumpTextures.set(key, bumpTexture);
            return bumpTexture;
        });
        this.bumpTexturePromises.set(key, promise);
        return promise;
    }

    uploadTexture(texture) {
        if (!this.warmTexture) return;
        try {
            this.warmTexture(texture);
        } catch {
            // The renderer may not be ready yet; the texture uploads on first use instead.
        }
    }

    getStats() {
        return {
            materials: this.materials.size,
            textures: this.textures.size,
            bumpTextures: this.bumpTextures.size,
            requestedTextures: this.totalTextures
        };
    }

    dispose() {
        this.disposed = true;
        if (this.prewarmHandle !== null) {
            if (typeof globalThis.cancelIdleCallback === "function") globalThis.cancelIdleCallback(this.prewarmHandle);
            else clearTimeout(this.prewarmHandle);
            this.prewarmHandle = null;
        }
        this.materials.forEach((material) => material.dispose());
        this.bumpTextures.forEach((texture) => texture.dispose());
        this.textures.forEach((texture) => texture.dispose());
        this.materials.clear();
        this.bumpTextures.clear();
        this.textures.clear();
        this.materialPromises.clear();
        this.bumpTexturePromises.clear();
        this.texturePromises.clear();
    }
}

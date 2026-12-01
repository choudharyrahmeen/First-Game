import * as THREE from "../vendor/three.module.js";

const UP = new THREE.Vector3(0, 1, 0);
const HIP_HEIGHT = 1.23;
const GROWL = 1;
const ROAR = 2;
const BREATH = 3;
const ATTACK = 4;
const ALERT = 5;

function makeSkinTexture() {
    if (typeof document === "undefined" || typeof document.createElement !== "function") return null;
    try {
        const size = 128;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const context = canvas.getContext("2d");
        if (!context) return null;
        const image = context.createImageData(size, size);
        let seed = 0x51f15e;
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                seed ^= seed << 13;
                seed ^= seed >>> 17;
                seed ^= seed << 5;
                const fine = ((seed >>> 24) / 255 - 0.5) * 28;
                const broad = Math.sin(x * 0.17 + Math.sin(y * 0.09) * 2.4) * 7;
                const pore = Math.sin(x * 1.73 + y * 2.19) * 2.5;
                const value = Math.max(0, Math.min(255, 174 + fine + broad + pore));
                const index = (y * size + x) * 4;
                image.data[index] = value;
                image.data[index + 1] = value;
                image.data[index + 2] = value;
                image.data[index + 3] = 255;
            }
        }
        context.putImageData(image, 0, 0);
        const texture = new THREE.CanvasTexture(canvas);
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(2.5, 3.5);
        texture.needsUpdate = true;
        return texture;
    } catch {
        return null;
    }
}

function makeShadowTexture() {
    const size = 32;
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const dx = (x + 0.5) / size * 2 - 1;
            const dy = (y + 0.5) / size * 2 - 1;
            const radius = Math.sqrt(dx * dx + dy * dy);
            const alpha = Math.pow(Math.max(0, 1 - radius), 1.7) * 175;
            const index = (y * size + x) * 4;
            data[index] = 255;
            data[index + 1] = 255;
            data[index + 2] = 255;
            data[index + 3] = alpha;
        }
    }
    const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    texture.needsUpdate = true;
    return texture;
}

function makeOrganicGeometry(points, segments) {
    return new THREE.LatheGeometry(
        points.map(([radius, y]) => new THREE.Vector2(radius, y)),
        segments
    );
}

function makeTube(points, radius, segments, radialSegments = 5) {
    const curve = new THREE.CatmullRomCurve3(
        points.map(([x, y, z]) => new THREE.Vector3(x, y, z))
    );
    return new THREE.TubeGeometry(curve, segments, radius, radialSegments, false);
}

function makeHeadGeometry(segments) {
    const geometry = new THREE.SphereGeometry(1, segments, Math.max(7, segments - 2));
    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
        let x = positions.getX(i);
        let y = positions.getY(i);
        let z = positions.getZ(i);
        const taper = y < -0.05 ? 0.8 + (y + 1) * 0.15 : 1;
        x *= taper;
        if (z < -0.2 && y > -0.1 && y < 0.55) z *= 0.91;
        if (y < -0.45) z *= 0.82;
        positions.setXYZ(i, x, y, z);
    }
    geometry.computeVertexNormals();
    return geometry;
}

function makeFootGeometry(segments) {
    const geometry = new THREE.SphereGeometry(1, segments, Math.max(6, segments - 3));
    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
        let x = positions.getX(i);
        let y = positions.getY(i);
        let z = positions.getZ(i);
        if (z < -0.15) {
            x *= 1 + (-z - 0.15) * 0.12;
            if (y < 0) y *= 0.62;
        }
        if (z > 0.5) x *= 0.78;
        positions.setXYZ(i, x, y, z);
    }
    geometry.computeVertexNormals();
    return geometry;
}

function makeClothGeometry() {
    const widths = [1, 0.9, 0.72, 0.43, 0.09];
    const positions = [];
    const uvs = [];
    const indices = [];
    for (let row = 0; row < 5; row++) {
        const y = -row / 4;
        for (let column = 0; column < 2; column++) {
            const side = column === 0 ? -1 : 1;
            const tear = row === 4 ? side * 0.08 : 0;
            const x = side * widths[row] * 0.5 + tear;
            const z = Math.sin(row * 1.9 + column) * 0.065;
            positions.push(x, y, z);
            uvs.push(column, row / 4);
        }
        if (row < 4) {
            const start = row * 2;
            indices.push(start, start + 2, start + 1, start + 1, start + 2, start + 3);
        }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
}

export class CreatureModel {
    constructor(root, options = {}) {
        if (!root?.isGroup) throw new TypeError("CreatureModel requires a THREE.Group root.");
        const settings = options && typeof options === "object" ? options : {};
        this.root = root;
        this.graphics = settings.graphics === "low" || settings.graphics === "high"
            ? settings.graphics
            : "medium";
        this.seed = (Number.isFinite(settings.seed) ? settings.seed : 0x6d2b79f5) >>> 0;
        if (this.seed === 0) this.seed = 0x6d2b79f5;
        this.geometries = [];
        this.materials = [];
        this.textures = [];
        this.hiddenChildren = [];
        this.hiddenVisibility = [];
        this.fingers = [];
        this.cloth = [];
        this.disposed = false;
        this.clock = 0;
        this.enemyState = "idle";
        this.gesture = 0;
        this.gestureElapsed = 0;
        this.gestureDuration = 0;
        this.moveBlend = 0;
        this.phase = 0;
        this.lungeTimer = 2 + this._random() * 3;
        this.lungeAge = 10;
        this.twitchTimer = 0.8 + this._random() * 1.8;
        this.twitchRemaining = 0;
        this.twitchDuration = 0.2;
        this.twitchSign = 1;
        this.snapTimer = 4 + this._random() * 6;
        this.snapRemaining = 0;
        this.snapDuration = 0.22;
        this.snapTarget = 0;
        this.vocalTimer = 6 + this._random() * 8;
        this.emptyState = Object.freeze({});
        for (const child of root.children) {
            if (child.userData?.creatureModelRig) continue;
            this.hiddenChildren.push(child);
            this.hiddenVisibility.push(child.visible);
            child.visible = false;
        }
        this.rig = new THREE.Group();
        this.rig.name = "creature-model-rig";
        this.rig.userData.creatureModelRig = true;
        root.add(this.rig);
        const radialSegments = this.graphics === "high" ? 13 : this.graphics === "low" ? 7 : 10;
        const sphereSegments = this.graphics === "high" ? 16 : this.graphics === "low" ? 10 : 13;
        this.skinTexture = makeSkinTexture();
        if (this.skinTexture) this.textures.push(this.skinTexture);
        this.skin = this._material(new THREE.MeshStandardMaterial({
            color: 0x4a423b,
            roughness: 0.91,
            metalness: 0,
            bumpMap: this.skinTexture,
            bumpScale: this.skinTexture ? 0.019 : 0,
            roughnessMap: this.skinTexture
        }));
        this.tipSkin = this._material(new THREE.MeshStandardMaterial({
            color: 0x574d43,
            roughness: 0.84,
            bumpMap: this.skinTexture,
            bumpScale: this.skinTexture ? 0.012 : 0
        }));
        this.clothMaterial = this._material(new THREE.MeshStandardMaterial({
            color: 0x111012,
            roughness: 1,
            side: THREE.DoubleSide,
            bumpMap: this.skinTexture,
            bumpScale: this.skinTexture ? 0.012 : 0
        }));
        this.bone = this._material(new THREE.MeshStandardMaterial({
            color: 0x817766,
            roughness: 0.79
        }));
        this.socket = this._material(new THREE.MeshStandardMaterial({
            color: 0x030303,
            roughness: 1
        }));
        this.mouth = this._material(new THREE.MeshStandardMaterial({
            color: 0x160a0c,
            roughness: 0.96
        }));
        this.eye = this._material(new THREE.MeshStandardMaterial({
            color: 0x39080b,
            emissive: 0x8e111b,
            emissiveIntensity: 0.65,
            roughness: 0.34,
            metalness: 0.04
        }));
        this.scar = this._material(new THREE.MeshStandardMaterial({
            color: 0x68594d,
            roughness: 0.96
        }));
        this.vein = this._material(new THREE.MeshStandardMaterial({
            color: 0x342c2b,
            roughness: 0.92
        }));
        this.sphereGeometry = this._geometry(new THREE.SphereGeometry(1, sphereSegments, Math.max(7, sphereSegments - 3)));
        this.headGeometry = this._geometry(makeHeadGeometry(sphereSegments));
        this.footGeometry = this._geometry(makeFootGeometry(Math.max(9, sphereSegments - 2)));
        this.upperGeometry = this._geometry(makeOrganicGeometry([
            [0.62, -0.5], [0.78, -0.38], [0.9, -0.16], [0.84, 0.08], [0.64, 0.35], [0.52, 0.5]
        ], radialSegments));
        this.lowerGeometry = this._geometry(makeOrganicGeometry([
            [0.42, -0.5], [0.58, -0.34], [0.66, -0.12], [0.58, 0.12], [0.4, 0.36], [0.31, 0.5]
        ], radialSegments));
        this.digitGeometry = this._geometry(new THREE.CylinderGeometry(1, 0.55, 1, this.graphics === "low" ? 5 : 6, 1));
        this.toothGeometry = this._geometry(new THREE.ConeGeometry(1, 1, 5, 1));
        this.ribGeometry = this._geometry(makeTube([
            [0.018, 0.015, -0.184], [0.12, -0.006, -0.172], [0.255, -0.035, -0.09],
            [0.292, -0.025, 0.025], [0.235, 0.005, 0.135], [0.16, 0.035, 0.165]
        ], 0.0085, this.graphics === "high" ? 12 : 9, 5));
        this.scarGeometry = this._geometry(makeTube([
            [0, 0, 0], [0.018, -0.045, -0.004], [0.006, -0.1, -0.002], [0.025, -0.155, 0.002]
        ], 0.0025, 7, 4));
        this.veinGeometry = this._geometry(makeTube([
            [0, 0, 0], [-0.018, -0.04, -0.002], [0.012, -0.085, -0.004], [-0.008, -0.135, 0]
        ], 0.0018, 7, 4));
        this.clothGeometry = this._geometry(makeClothGeometry());
        this.shadowGeometry = this._geometry(new THREE.PlaneGeometry(1.45, 1.16));
        this._buildTorso();
        this._buildHead();
        this.leftArm = this._buildArm(-1);
        this.rightArm = this._buildArm(1);
        this.leftLeg = this._buildLeg(-1);
        this.rightLeg = this._buildLeg(1);
        this._buildCloth();
        this._buildDetails();
        this._buildShadow();
        this.rig.traverse((object) => {
            if (!object.isMesh) return;
            object.castShadow = this.graphics !== "low" && object !== this.shadow;
            object.receiveShadow = object !== this.shadow;
        });
    }

    _geometry(geometry) {
        this.geometries.push(geometry);
        return geometry;
    }

    _material(material) {
        this.materials.push(material);
        return material;
    }

    _mesh(parent, geometry, material, x, y, z, sx, sy, sz) {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(x, y, z);
        mesh.scale.set(sx, sy, sz);
        parent.add(mesh);
        return mesh;
    }

    _joint(parent, x, y, z) {
        const joint = new THREE.Group();
        joint.position.set(x, y, z);
        parent.add(joint);
        return joint;
    }

    _segment(parent, geometry, material, length, radius, depth = 1) {
        return this._mesh(parent, geometry, material, 0, -length * 0.5, 0, radius, length, radius * depth);
    }

    _link(parent, geometry, material, ax, ay, az, bx, by, bz, radius, depth = 1) {
        const dx = bx - ax;
        const dy = by - ay;
        const dz = bz - az;
        const length = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.0001;
        const mesh = this._mesh(
            parent, geometry, material,
            (ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5,
            radius, length, radius * depth
        );
        mesh.quaternion.setFromUnitVectors(UP, new THREE.Vector3(dx / length, dy / length, dz / length));
        return mesh;
    }

    _buildTorso() {
        this.hips = this._joint(this.rig, 0, HIP_HEIGHT, 0);
        this.torso = this._joint(this.hips, 0, 0.02, 0);
        this._mesh(this.hips, this.sphereGeometry, this.skin, 0, -0.02, 0, 0.245, 0.16, 0.165);
        this.abdomen = this._mesh(this.torso, this.sphereGeometry, this.skin, 0, 0.12, 0.008, 0.215, 0.29, 0.14);
        this.chest = this._mesh(this.torso, this.sphereGeometry, this.skin, -0.012, 0.43, 0.005, 0.29, 0.37, 0.175);
        this.ribCage = this._joint(this.torso, 0, 0, 0);
        this._link(this.ribCage, this.digitGeometry, this.bone, 0, 0.25, -0.181, 0, 0.65, -0.181, 0.011, 0.72);
        const ribCount = this.graphics === "low" ? 5 : 6;
        const ribWidths = [0.72, 0.84, 0.97, 1.04, 1, 0.85, 0.7];
        for (let i = 0; i < ribCount; i++) {
            for (const side of [-1, 1]) {
                const rib = this._mesh(
                    this.ribCage, this.ribGeometry, this.skin,
                    0, 0.265 + i * 0.064, 0,
                    side * ribWidths[i], 0.82 + i * 0.045, 0.88 + i * 0.025
                );
                rib.rotation.z = side * (0.025 + i * 0.006);
            }
        }
        this.spine = this._joint(this.torso, 0, 0, 0);
        const spineCount = this.graphics === "low" ? 5 : 6;
        for (let i = 0; i < spineCount; i++) {
            this._mesh(
                this.spine, this.sphereGeometry, this.skin,
                Math.sin(i * 1.7) * 0.006, 0.08 + i * 0.112, 0.166 + i * 0.001,
                0.026 + (i % 2) * 0.004, 0.034, 0.029
            );
        }
        for (const side of [-1, 1]) {
            const blade = this._mesh(this.torso, this.sphereGeometry, this.skin, side * 0.17, 0.55, 0.157, 0.105, 0.18, 0.024);
            blade.rotation.z = side * -0.28;
            blade.rotation.y = side * 0.16;
            this._link(this.torso, this.digitGeometry, this.bone, 0, 0.72, -0.105, side * 0.275, 0.655, -0.035, 0.014, 0.8);
        }
        this.neck = this._mesh(this.torso, this.sphereGeometry, this.skin, 0, 0.84, -0.008, 0.078, 0.17, 0.075);
        for (const side of [-1, 1]) {
            this._link(this.torso, this.digitGeometry, this.skin, side * 0.043, 0.73, -0.073, side * 0.052, 0.97, -0.052, 0.009, 0.72);
        }
    }

    _buildHead() {
        this.head = this._joint(this.torso, 0, 1, -0.025);
        this.head.rotation.x = -0.025;
        this._mesh(this.head, this.headGeometry, this.skin, 0, 0.29, 0, 0.145, 0.225, 0.137);
        this._mesh(this.head, this.sphereGeometry, this.skin, -0.008, 0.265, -0.105, 0.115, 0.176, 0.079);
        this._link(this.head, this.digitGeometry, this.skin, -0.108, 0.382, -0.171, 0.105, 0.394, -0.168, 0.015, 0.82);
        for (const side of [-1, 1]) {
            this._mesh(this.head, this.sphereGeometry, this.skin, side * 0.089, 0.284, -0.157, 0.043, 0.026, 0.029);
            this._mesh(this.head, this.sphereGeometry, this.socket, side * 0.058, 0.343 + (side > 0 ? 0.004 : 0), -0.176, 0.05, 0.032, 0.019);
            this._mesh(this.head, this.sphereGeometry, this.eye, side * 0.058, 0.341 + (side > 0 ? 0.004 : 0), -0.194, 0.0105, 0.0085, 0.007);
            const ear = this._mesh(this.head, this.sphereGeometry, this.skin, side * 0.143, 0.3, 0.002, 0.024, 0.052, 0.018);
            ear.rotation.z = side * -0.14;
        }
        const nose = this._mesh(this.head, this.toothGeometry, this.socket, 0.002, 0.286, -0.188, 0.021, 0.052, 0.013);
        nose.rotation.z = Math.PI;
        this._mesh(this.head, this.sphereGeometry, this.mouth, 0, 0.205, -0.183, 0.081, 0.015, 0.024);
        this.jaw = this._joint(this.head, 0, 0.225, -0.03);
        this.jaw.rotation.x = -0.025;
        this._mesh(this.jaw, this.sphereGeometry, this.skin, 0, -0.085, -0.095, 0.102, 0.073, 0.09);
        for (let i = 0; i < 5; i++) {
            const x = (i - 2) * 0.027;
            const height = 0.026 + (i === 1 || i === 3 ? 0.006 : 0);
            const upper = this._mesh(this.head, this.toothGeometry, this.bone, x, 0.222, -0.197, 0.007, height, 0.007);
            upper.rotation.z = Math.PI + (i - 2) * 0.045;
            const lower = this._mesh(this.jaw, this.toothGeometry, this.bone, x * 0.96, -0.037, -0.164, 0.0065, height * 0.82, 0.0065);
            lower.rotation.z = (i - 2) * -0.035;
        }
    }

    _buildArm(side) {
        const shoulder = this._joint(this.torso, side * 0.295, side < 0 ? 0.65 : 0.625, 0.005);
        shoulder.rotation.z = side * 0.11;
        this._mesh(shoulder, this.sphereGeometry, this.skin, 0, 0, 0, 0.112, 0.12, 0.108);
        const upperLength = side < 0 ? 0.63 : 0.67;
        const lowerLength = side < 0 ? 0.59 : 0.55;
        this._segment(shoulder, this.upperGeometry, this.skin, upperLength, side < 0 ? 0.082 : 0.088, 0.86);
        const elbow = this._joint(shoulder, 0, -upperLength, 0);
        elbow.rotation.x = side < 0 ? 0.12 : 0.2;
        this._mesh(elbow, this.sphereGeometry, this.skin, 0, 0, 0, 0.061, 0.065, 0.058);
        this._segment(elbow, this.lowerGeometry, this.skin, lowerLength, side < 0 ? 0.061 : 0.067, 0.8);
        const wrist = this._joint(elbow, 0, -lowerLength, 0);
        this._mesh(wrist, this.sphereGeometry, this.skin, 0, 0, 0, 0.037, 0.05, 0.034);
        this._mesh(wrist, this.sphereGeometry, this.skin, 0, -0.082, -0.004, 0.052, 0.092, 0.032);
        const fingerLengths = side < 0
            ? [[0.086, 0.071, 0.056], [0.105, 0.084, 0.065], [0.112, 0.089, 0.069], [0.096, 0.077, 0.059]]
            : [[0.091, 0.074, 0.058], [0.108, 0.086, 0.067], [0.116, 0.092, 0.071], [0.099, 0.079, 0.061]];
        for (let i = 0; i < 4; i++) {
            const lengths = fingerLengths[i];
            const finger = this._joint(wrist, (i - 1.5) * 0.024, -0.157 + Math.abs(i - 1.5) * 0.006, -0.006);
            finger.rotation.z = (i - 1.5) * 0.045;
            const middle = this._joint(finger, 0, -lengths[0], 0);
            const tip = this._joint(middle, 0, -lengths[1], 0);
            this._segment(finger, this.digitGeometry, this.skin, lengths[0], 0.0135 - i * 0.0005, 0.82);
            this._segment(middle, this.digitGeometry, this.skin, lengths[1], 0.0115 - i * 0.0004, 0.78);
            this._segment(tip, this.digitGeometry, this.tipSkin, lengths[2], 0.009 - i * 0.0003, 0.72);
            this.fingers.push({
                root: finger,
                middle,
                tip,
                side,
                index: i,
                thumb: false,
                spread: (i - 1.5) * 0.045,
                length: lengths[0] + lengths[1] + lengths[2]
            });
        }
        const thumb = this._joint(wrist, side * 0.048, -0.074, -0.005);
        thumb.rotation.z = side * 0.82;
        thumb.rotation.y = side * -0.22;
        const thumbMiddle = this._joint(thumb, 0, -0.086, 0);
        this._segment(thumb, this.digitGeometry, this.skin, 0.086, 0.015, 0.84);
        this._segment(thumbMiddle, this.digitGeometry, this.tipSkin, 0.112, 0.011, 0.76);
        this.fingers.push({
            root: thumb,
            middle: thumbMiddle,
            tip: thumbMiddle,
            side,
            index: 4,
            thumb: true,
            spread: side * 0.82,
            length: 0.198
        });
        return { side, shoulder, elbow, wrist, upperLength, lowerLength };
    }

    _buildLeg(side) {
        const hip = this._joint(this.hips, side * 0.145, side < 0 ? -0.035 : -0.02, side < 0 ? 0.015 : 0);
        hip.rotation.x = side < 0 ? -0.035 : 0.055;
        hip.rotation.z = side * 0.025;
        this._mesh(hip, this.sphereGeometry, this.skin, 0, 0, 0, 0.108, 0.102, 0.1);
        const thighLength = side < 0 ? 0.56 : 0.6;
        const shinLength = side < 0 ? 0.57 : 0.55;
        this._segment(hip, this.upperGeometry, this.skin, thighLength, side < 0 ? 0.103 : 0.11, 0.88);
        const knee = this._joint(hip, 0, -thighLength, 0);
        knee.rotation.x = side < 0 ? -0.08 : -0.16;
        this._mesh(knee, this.sphereGeometry, this.skin, 0, 0, 0, 0.071, 0.074, 0.069);
        this._mesh(knee, this.sphereGeometry, this.tipSkin, 0, -0.002, -0.06, 0.052, 0.058, 0.027);
        this._segment(knee, this.lowerGeometry, this.skin, shinLength, side < 0 ? 0.072 : 0.078, 0.82);
        const ankle = this._joint(knee, 0, -shinLength, 0);
        this._mesh(ankle, this.sphereGeometry, this.skin, 0, 0, 0, 0.048, 0.061, 0.047);
        const foot = this._joint(ankle, 0, 0, 0);
        foot.rotation.x = side < 0 ? 0.06 : 0.11;
        this._mesh(foot, this.footGeometry, this.skin, 0, -0.043, -0.086, 0.083, 0.052, side < 0 ? 0.177 : 0.195);
        return { side, hip, knee, ankle, foot, thighLength, shinLength };
    }

    _addCloth(parent, x, y, z, width, length, rx, ry, rz, strength = 1) {
        const pivot = this._joint(parent, x, y, z);
        pivot.rotation.set(rx, ry, rz);
        const mesh = this._mesh(pivot, this.clothGeometry, this.clothMaterial, 0, 0, 0, width, length, 1);
        this.cloth.push({
            pivot,
            mesh,
            baseX: rx,
            baseZ: rz,
            phase: this._random() * Math.PI * 2,
            strength
        });
    }

    _buildCloth() {
        this._addCloth(this.hips, -0.16, 0.07, -0.13, 0.18, 0.58, -0.04, -0.22, -0.05, 1);
        this._addCloth(this.hips, 0, 0.08, -0.155, 0.22, 0.74, 0.02, 0.03, 0.035, 1.15);
        if (this.graphics !== "low") this._addCloth(this.hips, 0.16, 0.06, -0.12, 0.17, 0.63, -0.03, 0.28, 0.06, 0.95);
        if (this.graphics !== "low") this._addCloth(this.rightArm.shoulder, 0.015, -0.47, 0.025, 0.14, 0.35, 0.05, 0.2, -0.08, 0.7);
        if (this.graphics !== "low") this._addCloth(this.leftLeg.hip, -0.02, -0.14, 0.035, 0.15, 0.39, 0.03, -0.15, 0.04, 0.8);
    }

    _buildDetails() {
        const count = this.graphics === "low" ? 1 : 3;
        if (count > 0) {
            const cheek = this._mesh(this.head, this.scarGeometry, this.scar, -0.052, 0.417, -0.181, 0.85, 0.9, 1);
            cheek.rotation.z = -0.38;
        }
        if (count > 1) {
            const chest = this._mesh(this.torso, this.scarGeometry, this.scar, 0.025, 0.59, -0.188, 1.15, 1.25, 1);
            chest.rotation.z = 0.24;
            const forearm = this._mesh(this.leftArm.elbow, this.scarGeometry, this.scar, -0.005, -0.08, -0.052, 0.8, 1.35, 1);
            forearm.rotation.z = -0.12;
        }
        if (count > 0) {
            const temple = this._mesh(this.head, this.veinGeometry, this.vein, 0.092, 0.397, -0.163, 0.72, 0.8, 1);
            temple.rotation.z = 0.52;
        }
        if (count > 1) {
            const chestVein = this._mesh(this.torso, this.veinGeometry, this.vein, -0.13, 0.57, -0.163, 1.2, 1.5, 1);
            chestVein.rotation.z = -0.48;
            const armVein = this._mesh(this.rightArm.elbow, this.veinGeometry, this.vein, 0.012, -0.1, -0.05, 0.75, 1.55, 1);
            armVein.rotation.z = 0.18;
        }
    }

    _buildShadow() {
        const texture = makeShadowTexture();
        this.textures.push(texture);
        const material = this._material(new THREE.MeshBasicMaterial({
            map: texture,
            color: 0x000000,
            transparent: true,
            opacity: 0.52,
            depthWrite: false,
            toneMapped: false
        }));
        this.shadow = this._mesh(this.rig, this.shadowGeometry, material, 0, 0.012, 0, 1, 1, 1);
        this.shadow.rotation.x = -Math.PI * 0.5;
        this.shadow.renderOrder = 1;
    }

    _random() {
        let value = this.seed >>> 0;
        value ^= value << 13;
        value ^= value >>> 17;
        value ^= value << 5;
        this.seed = value >>> 0;
        return this.seed / 4294967296;
    }

    _damp(value, target, rate, dt) {
        return value + (target - value) * (1 - 1 / (1 + rate * dt));
    }

    _smooth(value) {
        const clamped = Math.max(0, Math.min(1, value));
        return clamped * clamped * (3 - 2 * clamped);
    }

    triggerGesture(type) {
        if (this.disposed) return false;
        let gesture = 0;
        let duration = 0;
        if (type === "growl") {
            gesture = GROWL;
            duration = 1.65;
        } else if (type === "roar") {
            gesture = ROAR;
            duration = 2.05;
        } else if (type === "breath") {
            gesture = BREATH;
            duration = 1.35;
        } else if (type === "attack") {
            gesture = ATTACK;
            duration = 1.1;
        } else if (type === "alert") {
            gesture = ALERT;
            duration = 0.85;
        }
        if (!gesture) return false;
        this.gesture = gesture;
        this.gestureElapsed = 0;
        this.gestureDuration = duration;
        return true;
    }

    update(dt, state) {
        if (this.disposed) return;
        const delta = Number.isFinite(dt) ? Math.max(0, Math.min(0.05, dt)) : 0;
        const source = state && typeof state === "object" ? state : this.emptyState;
        this.clock += delta;
        const time = Number.isFinite(source.time) ? source.time : this.clock;
        const enemyState = typeof source.enemyState === "string" ? source.enemyState : "idle";
        const moving = source.moving === true;
        const speed = Number.isFinite(source.speed) ? Math.max(0, Math.min(5, source.speed)) : 0;
        const awareness = Number.isFinite(source.awareness) ? Math.max(0, Math.min(1, source.awareness)) : 0;
        const yaw = Number.isFinite(source.yaw) ? source.yaw : 0;
        const playerPosition = source.playerPosition;
        const chase = enemyState === "chase";
        const searching = ["search", "investigate", "lost", "return"].includes(enemyState);
        if (enemyState !== this.enemyState) {
            if (chase && this.gesture !== ATTACK) this.triggerGesture("alert");
            if (enemyState === "idle" || enemyState === "patrol") this.vocalTimer = Math.min(this.vocalTimer, 3.5);
            this.enemyState = enemyState;
        }
        this.vocalTimer -= delta;
        if (this.vocalTimer <= 0 && !chase && this.gesture === 0) {
            this.triggerGesture(this._random() > 0.58 ? "growl" : "breath");
            this.vocalTimer = 7 + this._random() * 9;
        }
        if (this.gesture > 0) {
            this.gestureElapsed += delta;
            if (this.gestureElapsed >= this.gestureDuration) {
                this.gesture = 0;
                this.gestureElapsed = this.gestureDuration;
            }
        }
        const gestureProgress = this.gesture > 0 ? Math.min(1, this.gestureElapsed / this.gestureDuration) : 0;
        const gestureEnvelope = this.gesture > 0 ? Math.sin(gestureProgress * Math.PI) : 0;
        const growl = this.gesture === GROWL ? gestureEnvelope : 0;
        const roar = this.gesture === ROAR ? gestureEnvelope : 0;
        const breathGesture = this.gesture === BREATH ? gestureEnvelope : 0;
        const alert = this.gesture === ALERT ? gestureEnvelope : 0;
        let attackWindup = 0;
        let attackStrike = 0;
        if (this.gesture === ATTACK) {
            if (gestureProgress < 0.4) {
                attackWindup = this._smooth(gestureProgress / 0.4);
            } else if (gestureProgress < 0.58) {
                attackStrike = this._smooth((gestureProgress - 0.4) / 0.18);
            } else {
                attackStrike = 1 - this._smooth((gestureProgress - 0.58) / 0.42);
            }
        }
        this.lungeTimer -= delta;
        if (chase && moving && this.lungeTimer <= 0 && this.gesture !== ATTACK) {
            this.lungeAge = 0;
            this.lungeTimer = 2.7 + this._random() * 3.8;
        }
        this.lungeAge += delta;
        const lunge = this.lungeAge < 0.62
            ? Math.sin(this.lungeAge / 0.62 * Math.PI) * (0.45 + awareness * 0.55)
            : 0;
        this.twitchTimer -= delta;
        if (this.twitchTimer <= 0 && this.twitchRemaining <= 0) {
            this.twitchRemaining = 0.16 + this._random() * 0.16;
            this.twitchDuration = this.twitchRemaining;
            this.twitchSign = this._random() > 0.5 ? 1 : -1;
            this.twitchTimer = 0.9 + this._random() * 2.8;
        }
        if (this.twitchRemaining > 0) this.twitchRemaining = Math.max(0, this.twitchRemaining - delta);
        const twitchProgress = this.twitchRemaining > 0 ? 1 - this.twitchRemaining / this.twitchDuration : 1;
        const twitch = this.twitchRemaining > 0 ? Math.sin(twitchProgress * Math.PI) * this.twitchSign : 0;
        this.snapTimer -= delta;
        if (this.snapTimer <= 0 && this.snapRemaining <= 0) {
            this.snapRemaining = 0.18 + this._random() * 0.09;
            this.snapDuration = this.snapRemaining;
            this.snapTarget = (this._random() > 0.5 ? 1 : -1) * (0.28 + this._random() * 0.36);
            this.snapTimer = 4.5 + this._random() * 7.5;
        }
        if (this.snapRemaining > 0) this.snapRemaining = Math.max(0, this.snapRemaining - delta);
        const snapProgress = this.snapRemaining > 0 ? 1 - this.snapRemaining / this.snapDuration : 1;
        const snap = this.snapRemaining > 0 ? Math.sin(snapProgress * Math.PI) : 0;
        this.moveBlend = this._damp(this.moveBlend, moving ? 1 : 0, moving ? 7 : 4, delta);
        this.phase += delta * (moving ? 3.4 + Math.max(0.4, speed) * 1.35 : 0.45);
        const swingLeft = Math.sin(this.phase);
        const swingRight = Math.sin(this.phase + 0.43);
        const liftLeft = Math.max(0, swingLeft);
        const liftRight = Math.max(0, swingRight);
        const limp = liftRight * liftRight * this.moveBlend;
        const weight = Math.sin(time * 0.43) + Math.sin(time * 0.91 + 0.8) * 0.32;
        const breathing = Math.sin(time * 1.48) + Math.sin(time * 0.77 + 1.1) * 0.28;
        const inhale = breathing * 0.5 + 0.5;
        let playerAngle = 0;
        let hasPlayer = false;
        if (playerPosition && Number.isFinite(playerPosition.x) && Number.isFinite(playerPosition.z)) {
            const dx = playerPosition.x - this.root.position.x;
            const dz = playerPosition.z - this.root.position.z;
            const angle = Math.atan2(-dx, -dz) - yaw;
            playerAngle = Math.atan2(Math.sin(angle), Math.cos(angle));
            hasPlayer = true;
        }
        const scan = Math.sin(time * 0.83) * 0.36 + Math.sin(time * 0.29 + 1.7) * 0.12;
        let lookTarget = searching ? scan : Math.sin(time * 0.23) * 0.055;
        if (hasPlayer && (chase || awareness > 0.48)) {
            const tracking = chase ? 0.82 : Math.min(0.62, awareness * 0.62);
            lookTarget = playerAngle * tracking + (searching ? scan * 0.28 : 0);
        }
        lookTarget += this.snapTarget * snap + alert * playerAngle * 0.18;
        lookTarget = Math.max(-1.08, Math.min(1.08, lookTarget));
        const headRate = snap > 0.01 || alert > 0.05 ? 22 : 6;
        this.head.rotation.y = this._damp(this.head.rotation.y, lookTarget, headRate, delta);
        this.head.rotation.x = this._damp(
            this.head.rotation.x,
            -0.025 + breathing * 0.009 + roar * 0.22 - alert * 0.035 - attackWindup * 0.06 + attackStrike * 0.09 + twitch * 0.012,
            snap > 0.01 ? 18 : 7,
            delta
        );
        this.head.rotation.z = this._damp(
            this.head.rotation.z,
            -weight * 0.016 + twitch * 0.032 + this.snapTarget * snap * 0.045,
            9,
            delta
        );
        this.head.position.y = this._damp(this.head.position.y, 1 + inhale * 0.004 + alert * 0.012, 7, delta);
        this.neck.rotation.x = this.head.rotation.x * 0.18;
        this.neck.rotation.z = this.head.rotation.z * 0.16;
        this.neck.scale.y = 0.17 * (1 + inhale * 0.018);
        let jawOpen = 0.012 + inhale * 0.012;
        if (growl > 0) jawOpen += growl * (0.075 + (0.5 + 0.5 * Math.sin(this.gestureElapsed * 23)) * 0.085);
        if (roar > 0) jawOpen += roar * 0.29;
        if (breathGesture > 0) jawOpen += breathGesture * (0.025 + inhale * 0.025);
        if (alert > 0) jawOpen += alert * 0.045;
        if (attackWindup > 0) jawOpen += attackWindup * 0.13;
        if (attackStrike > 0) jawOpen += attackStrike * 0.025;
        this.jaw.rotation.x = this._damp(this.jaw.rotation.x, -0.025 - jawOpen, 14, delta);
        this.eye.emissiveIntensity = 0.52 + awareness * 0.58 + alert * 0.75 + roar * 0.28;
        this.hips.position.x = this._damp(this.hips.position.x, weight * 0.018, 4, delta);
        this.hips.position.y = HIP_HEIGHT + breathing * 0.004 - limp * 0.014 + attackWindup * 0.025 - attackStrike * 0.007;
        this.hips.position.z = this._damp(this.hips.position.z, -lunge * 0.1 + attackWindup * 0.035 - attackStrike * 0.09, 9, delta);
        this.hips.rotation.x = this._damp(this.hips.rotation.x, -lunge * 0.025 - attackStrike * 0.025, 7, delta);
        this.hips.rotation.y = this._damp(this.hips.rotation.y, (swingLeft - swingRight) * this.moveBlend * 0.018, 5, delta);
        this.hips.rotation.z = this._damp(this.hips.rotation.z, weight * 0.018 + limp * 0.034 - attackWindup * 0.018, 5, delta);
        this.torso.rotation.x = this._damp(
            this.torso.rotation.x,
            -(chase ? 0.065 : searching ? 0.022 : 0) + roar * 0.07 - lunge * 0.065 - attackStrike * 0.07 + breathing * 0.006,
            6,
            delta
        );
        this.torso.rotation.y = this._damp(this.torso.rotation.y, -this.head.rotation.y * 0.08 + Math.sin(time * 0.37) * 0.014, 4, delta);
        this.torso.rotation.z = this._damp(this.torso.rotation.z, -weight * 0.012 + twitch * 0.018 + roar * 0.018, 5, delta);
        const chestExpansion = inhale * 0.024 + breathGesture * 0.018 + roar * 0.035;
        this.chest.scale.set(0.29 * (1 + inhale * 0.009), 0.37 * (1 + inhale * 0.014 + roar * 0.022), 0.175 * (1 + chestExpansion));
        this.abdomen.scale.set(0.215 * (1 + inhale * 0.006), 0.29 * (1 + inhale * 0.01), 0.14 * (1 + inhale * 0.018));
        this.ribCage.scale.set(1 + inhale * 0.006, 1 + inhale * 0.007, 1 + chestExpansion * 0.8);
        this.ribCage.position.y = inhale * 0.003;
        this.spine.position.z = breathing * 0.0015;
        const armSwing = (chase ? 0.32 : 0.22) * this.moveBlend;
        const leftShoulderX = -swingLeft * armSwing + 0.025 + breathing * 0.008 + alert * 0.12 + growl * 0.035 - roar * 0.08;
        const rightShoulderX = -swingRight * armSwing + 0.06 + breathing * 0.009 + alert * 0.1 + growl * 0.04 - roar * 0.1
            - attackWindup * 0.88 + attackStrike * 1.12;
        const leftShoulderZ = -0.11 - alert * 0.17 - roar * 0.13 + twitch * 0.025;
        const rightShoulderZ = 0.13 + alert * 0.17 + roar * 0.13 + attackWindup * 0.16 - attackStrike * 0.08 - twitch * 0.02;
        this.leftArm.shoulder.rotation.x = this._damp(this.leftArm.shoulder.rotation.x, leftShoulderX, 9, delta);
        this.rightArm.shoulder.rotation.x = this._damp(this.rightArm.shoulder.rotation.x, rightShoulderX, attackWindup + attackStrike > 0 ? 15 : 9, delta);
        this.leftArm.shoulder.rotation.z = this._damp(this.leftArm.shoulder.rotation.z, leftShoulderZ, 7, delta);
        this.rightArm.shoulder.rotation.z = this._damp(this.rightArm.shoulder.rotation.z, rightShoulderZ, attackWindup + attackStrike > 0 ? 15 : 7, delta);
        this.leftArm.shoulder.rotation.y = this._damp(this.leftArm.shoulder.rotation.y, 0.035 + this.head.rotation.y * 0.05, 5, delta);
        this.rightArm.shoulder.rotation.y = this._damp(this.rightArm.shoulder.rotation.y, -0.065 + this.head.rotation.y * 0.04, 5, delta);
        const leftElbow = 0.12 + this.moveBlend * (0.1 + liftLeft * 0.09) + (chase ? 0.15 : 0) + alert * 0.1 + growl * 0.06;
        const rightElbow = 0.2 + this.moveBlend * (0.11 + liftRight * 0.08) + (chase ? 0.17 : 0) + alert * 0.12 + growl * 0.07
            + attackWindup * 0.58 - attackStrike * 0.19;
        this.leftArm.elbow.rotation.x = this._damp(this.leftArm.elbow.rotation.x, leftElbow, 5.5, delta);
        this.rightArm.elbow.rotation.x = this._damp(this.rightArm.elbow.rotation.x, rightElbow, attackWindup + attackStrike > 0 ? 13 : 5.5, delta);
        this.leftArm.elbow.rotation.z = this._damp(this.leftArm.elbow.rotation.z, -0.035 + weight * 0.008, 4, delta);
        this.rightArm.elbow.rotation.z = this._damp(this.rightArm.elbow.rotation.z, 0.05 - weight * 0.009 + attackWindup * 0.08, 5, delta);
        this.leftArm.wrist.rotation.x = this._damp(this.leftArm.wrist.rotation.x, -this.leftArm.shoulder.rotation.x * 0.12 + breathing * 0.008, 4, delta);
        this.rightArm.wrist.rotation.x = this._damp(this.rightArm.wrist.rotation.x, -this.rightArm.shoulder.rotation.x * 0.1 + attackStrike * 0.18 + twitch * 0.035, 5, delta);
        this.leftArm.wrist.rotation.z = this._damp(this.leftArm.wrist.rotation.z, -0.025 + weight * 0.012, 4, delta);
        this.rightArm.wrist.rotation.z = this._damp(this.rightArm.wrist.rotation.z, 0.035 - weight * 0.012 - attackStrike * 0.12, 5, delta);
        const leftHipX = swingLeft * (chase ? 0.39 : 0.32) * this.moveBlend - 0.035 + attackWindup * 0.04;
        const rightHipX = swingRight * (chase ? 0.34 : 0.27) * this.moveBlend + 0.055 + limp * 0.065 - attackWindup * 0.03;
        this.leftLeg.hip.rotation.x = this._damp(this.leftLeg.hip.rotation.x, leftHipX, 8, delta);
        this.rightLeg.hip.rotation.x = this._damp(this.rightLeg.hip.rotation.x, rightHipX, 8, delta);
        this.leftLeg.hip.rotation.z = this._damp(this.leftLeg.hip.rotation.z, -0.025 - weight * 0.008, 5, delta);
        this.rightLeg.hip.rotation.z = this._damp(this.rightLeg.hip.rotation.z, 0.025 + weight * 0.008 + limp * 0.018, 5, delta);
        const leftKnee = -0.08 - liftLeft * (chase ? 0.7 : 0.58) * this.moveBlend - (chase ? 0.06 * this.moveBlend : 0);
        const rightKnee = -0.16 - liftRight * (chase ? 0.58 : 0.48) * this.moveBlend - limp * 0.2;
        this.leftLeg.knee.rotation.x = this._damp(this.leftLeg.knee.rotation.x, leftKnee, 7, delta);
        this.rightLeg.knee.rotation.x = this._damp(this.rightLeg.knee.rotation.x, rightKnee, 6, delta);
        this.leftLeg.ankle.rotation.x = this._damp(
            this.leftLeg.ankle.rotation.x,
            -(this.leftLeg.hip.rotation.x + this.leftLeg.knee.rotation.x) * 0.68 + Math.max(0, -swingLeft) * this.moveBlend * 0.1,
            5,
            delta
        );
        this.rightLeg.ankle.rotation.x = this._damp(
            this.rightLeg.ankle.rotation.x,
            -(this.rightLeg.hip.rotation.x + this.rightLeg.knee.rotation.x) * 0.68 + Math.max(0, -swingRight) * this.moveBlend * 0.08,
            5,
            delta
        );
        this.leftLeg.foot.rotation.x = this._damp(this.leftLeg.foot.rotation.x, 0.06 - this.leftLeg.ankle.rotation.x * 0.35, 5, delta);
        this.rightLeg.foot.rotation.x = this._damp(this.rightLeg.foot.rotation.x, 0.11 - this.rightLeg.ankle.rotation.x * 0.35 - limp * 0.04, 5, delta);
        const fingerCurl = 0.07 + this.moveBlend * 0.11 + (chase ? 0.12 : 0) + growl * 0.08 + attackWindup * 0.18 + attackStrike * 0.82;
        for (let i = 0; i < this.fingers.length; i++) {
            const finger = this.fingers[i];
            const individual = finger.thumb ? 0.72 : 0.82 + finger.index * 0.075;
            const twitchOffset = finger.side > 0 && finger.index === 1 ? twitch * 0.08 : 0;
            const spread = finger.spread * (1 + alert * 0.55 + attackStrike * 0.42) + twitchOffset;
            finger.root.rotation.x = this._damp(finger.root.rotation.x, 0.055 + fingerCurl * individual, 8, delta);
            finger.middle.rotation.x = this._damp(finger.middle.rotation.x, fingerCurl * individual * 0.82 + attackStrike * 0.12, 7, delta);
            if (!finger.thumb) finger.tip.rotation.x = this._damp(finger.tip.rotation.x, fingerCurl * individual * 0.68 + attackStrike * 0.1, 6, delta);
            finger.root.rotation.z = this._damp(finger.root.rotation.z, spread, 8, delta);
        }
        for (let i = 0; i < this.cloth.length; i++) {
            const strip = this.cloth[i];
            const flutter = Math.sin(time * 1.37 + strip.phase) * 0.028 + Math.sin(time * 2.63 + strip.phase) * 0.012;
            strip.pivot.rotation.x = this._damp(
                strip.pivot.rotation.x,
                strip.baseX + flutter * strip.strength + this.moveBlend * speed * 0.014 * strip.strength - lunge * 0.09 * strip.strength,
                5,
                delta
            );
            strip.pivot.rotation.z = this._damp(
                strip.pivot.rotation.z,
                strip.baseZ + Math.sin(time * 0.93 + strip.phase) * 0.025 * strip.strength + weight * 0.009 * strip.strength,
                4,
                delta
            );
        }
        this.shadow.position.y = 0.012;
        this.shadow.scale.set(1 + inhale * 0.012 - lunge * 0.035, 1 + inhale * 0.012 - lunge * 0.035, 1);
    }

    dispose() {
        if (this.disposed) return;
        this.disposed = true;
        if (this.root && this.rig) this.root.remove(this.rig);
        for (let i = 0; i < this.hiddenChildren.length; i++) {
            this.hiddenChildren[i].visible = this.hiddenVisibility[i];
        }
        this.hiddenChildren.length = 0;
        this.hiddenVisibility.length = 0;
        for (const geometry of this.geometries) geometry.dispose();
        for (const material of this.materials) material.dispose();
        for (const texture of this.textures) texture.dispose();
        this.geometries.length = 0;
        this.materials.length = 0;
        this.textures.length = 0;
    }
}

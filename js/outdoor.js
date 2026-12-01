import * as THREE from "../vendor/three.module.js";
import { FURNITURE, WALLS } from "./room-data.js";
import { scaleBoxUVs } from "./geometry-utils.js";

function seededRandom(seed) {
    let value = seed >>> 0;
    return () => {
        value = (value * 1664525 + 1013904223) >>> 0;
        return value / 4294967296;
    };
}

function addBox(group, material, x, y, z, w, h, d, shadows = true) {
    const geometry = scaleBoxUVs(new THREE.BoxGeometry(w, h, d), w, h, d);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = shadows;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
}

function addCylinder(group, material, radiusTop, radiusBottom, height, x, y, z, segments = 10) {
    const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments),
        material
    );
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
}

function addBranch(group, material, start, end, radius) {
    const from = new THREE.Vector3(...start);
    const to = new THREE.Vector3(...end);
    const direction = to.clone().sub(from);
    const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.55, radius, direction.length(), 6),
        material
    );
    mesh.position.copy(from).add(to).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
}

function createDeadTree(x, z, height, random, materials) {
    const tree = new THREE.Group();
    tree.position.set(x, 0, z);
    const leanX = (random() - 0.5) * 0.8;
    const leanZ = (random() - 0.5) * 0.8;
    addBranch(tree, materials.darkWood, [0, 0, 0], [leanX, height * 0.72, leanZ], 0.2);
    for (let index = 0; index < 6; index += 1) {
        const amount = 0.35 + index * 0.09;
        const angle = index * 2.4 + random();
        const start = [leanX * amount, height * amount, leanZ * amount];
        const length = height * (0.28 - amount * 0.1);
        const end = [
            start[0] + Math.cos(angle) * length,
            start[1] + length * (0.45 + random() * 0.5),
            start[2] + Math.sin(angle) * length
        ];
        addBranch(tree, materials.darkWood, start, end, 0.09);
        for (let twig = 0; twig < 2; twig += 1) {
            const twigAngle = angle + (twig ? 0.8 : -0.7);
            addBranch(tree, materials.darkWood, end, [
                end[0] + Math.cos(twigAngle) * length * 0.55,
                end[1] + length * 0.35,
                end[2] + Math.sin(twigAngle) * length * 0.55
            ], 0.035);
        }
    }
    tree.userData.phase = random() * Math.PI * 2;
    return tree;
}

function createRain(room, count, material) {
    const random = seededRandom(room.minX * 313 + room.minZ * 71);
    const positions = new Float32Array(count * 6);
    const speeds = new Float32Array(count);
    for (let index = 0; index < count; index += 1) {
        const x = room.minX + random() * (room.maxX - room.minX);
        const y = random() * 13;
        const z = room.minZ + random() * (room.maxZ - room.minZ);
        positions.set([x, y, z, x - 0.08, y + 0.42, z + 0.03], index * 6);
        speeds[index] = 10 + random() * 7;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const rain = new THREE.LineSegments(geometry, material);
    rain.frustumCulled = false;
    rain.userData.speeds = speeds;
    rain.userData.room = room;
    return rain;
}

function createParticles(room, count, color, size, seed) {
    const random = seededRandom(seed);
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    for (let index = 0; index < count; index += 1) {
        positions[index * 3] = room.minX + random() * (room.maxX - room.minX);
        positions[index * 3 + 1] = 0.1 + random() * 6.5;
        positions[index * 3 + 2] = room.minZ + random() * (room.maxZ - room.minZ);
        speeds[index] = 0.25 + random() * 0.8;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
        color,
        size,
        transparent: true,
        opacity: color === 0xb7b2a6 ? 0.08 : 0.62,
        depthWrite: false,
        sizeAttenuation: true
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    points.userData.speeds = speeds;
    points.userData.room = room;
    return points;
}

function addFlowerBed(group, x, z, random, materials, addCollider) {
    addCollider(`flower-bed-${x}-${z}`, "flowerbed", x, z, 2.5, 1.15);
    addBox(group, materials.darkWood, x, 0.08, z, 2.5, 0.16, 1.15, false);
    for (let index = 0; index < 9; index += 1) {
        const flowerX = x - 1 + random() * 2;
        const flowerZ = z - 0.42 + random() * 0.84;
        const height = 0.24 + random() * 0.25;
        addCylinder(group, materials.leaf, 0.014, 0.02, height, flowerX, height / 2 + 0.14, flowerZ, 5);
        const blossom = new THREE.Mesh(
            new THREE.IcosahedronGeometry(0.075 + random() * 0.035, 0),
            index % 3 === 0 ? materials.bone : materials.red
        );
        blossom.position.set(flowerX, height + 0.16, flowerZ);
        group.add(blossom);
    }
}

function addBench(group, x, z, rotation, materials, addCollider) {
    const bench = new THREE.Group();
    const sideways = Math.abs(Math.sin(rotation)) > 0.5;
    addCollider(`bench-${x}-${z}`, "bench", x, z, sideways ? 0.62 : 2.3, sideways ? 2.3 : 0.62);
    bench.position.set(x, 0, z);
    bench.rotation.y = rotation;
    addBox(bench, materials.wood, 0, 0.48, 0, 2.3, 0.14, 0.62);
    addBox(bench, materials.darkWood, 0, 0.86, 0.27, 2.3, 0.62, 0.1);
    [-0.88, 0.88].forEach((offset) => {
        addBox(bench, materials.metal, offset, 0.24, 0, 0.12, 0.48, 0.5);
    });
    group.add(bench);
}

function addStatue(group, x, z, materials, addCollider) {
    const statue = new THREE.Group();
    addCollider(`statue-${x}-${z}`, "statue", x, z, 0.9, 0.9);
    statue.position.set(x, 0, z);
    statue.rotation.y = x > 0 ? -0.5 : 0.5;
    addBox(statue, materials.wall, 0, 0.45, 0, 0.9, 0.9, 0.9);
    addCylinder(statue, materials.bone, 0.24, 0.4, 1.25, 0, 1.48, 0, 7);
    const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 1), materials.bone);
    head.position.set(0, 2.25, 0);
    head.rotation.z = 0.18;
    statue.add(head);
    addBranch(statue, materials.bone, [-0.18, 1.85, 0], [-0.62, 1.25, -0.12], 0.09);
    addBranch(statue, materials.bone, [0.18, 1.85, 0], [0.52, 2.15, -0.18], 0.09);
    group.add(statue);
}

function addBrokenLamp(group, x, z, index, materials, addCollider) {
    const lamp = new THREE.Group();
    addCollider(`garden-lamp-${x}-${z}`, "lamp", x, z, 0.35, 0.35);
    lamp.position.set(x, 0, z);
    addCylinder(lamp, materials.metal, 0.055, 0.1, 2.8, 0, 1.4, 0, 8);
    addBox(lamp, materials.metal, 0, 2.82, 0, 0.42, 0.08, 0.42);
    const glass = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.42, 6, 1, true), materials.glass);
    glass.position.y = 3.02;
    lamp.add(glass);
    for (let bar = 0; bar < 4; bar += 1) {
        const angle = bar * Math.PI / 2;
        addBox(lamp, materials.metal, Math.cos(angle) * 0.2, 3.02, Math.sin(angle) * 0.2, 0.025, 0.45, 0.025, false);
    }
    if (index % 2 === 0) {
        const light = new THREE.PointLight(0xc5b184, 0.7, 7, 2);
        light.position.y = 2.95;
        lamp.add(light);
        group.userData.gardenLights.push({ light, phase: index * 1.7, broken: false });
    } else {
        lamp.rotation.z = 0.14;
        group.userData.gardenLights.push({ light: null, phase: index, broken: true });
    }
    group.add(lamp);
}

function addGate(group, z, materials, addCollider) {
    [-8, 8].forEach((x) => {
        addBox(group, materials.wall, x, 1.25, z, 0.65, 2.5, 0.65);
        addCollider(`gate-post-${x}-${z}`, "gate", x, z, 0.65, 0.65);
    });
    [-1, 1].forEach((side) => {
        const leaf = new THREE.Group();
        leaf.position.set(side * 2, 0, z);
        leaf.rotation.y = side * 0.72;
        addBox(leaf, materials.metal, side * 3, 0.75, 0, 6, 0.08, 0.08);
        addBox(leaf, materials.metal, side * 3, 1.85, 0, 6, 0.08, 0.08);
        for (let bar = 0; bar <= 12; bar += 1) {
            const x = side * (bar * 0.5);
            addBox(leaf, materials.metal, x, 1.3, 0, 0.055, 2.25, 0.055);
            if (bar < 12) addBranch(leaf, materials.metal, [x, 0.75, 0], [x + side * 0.5, 1.85, 0], 0.025);
        }
        group.add(leaf);
    });
}

export function buildOutdoorArea(group, room, materials, rainMaterial) {
    const width = room.maxX - room.minX;
    const depth = room.maxZ - room.minZ;
    const centerX = (room.minX + room.maxX) / 2;
    const centerZ = (room.minZ + room.maxZ) / 2;
    const random = seededRandom(room.id.length * 487 + room.minZ);
    const movingTrees = [];
    const movingBushes = [];
    const movingGrass = [];
    const disposableMaterials = [];
    const colliders = [];
    const addCollider = (id, type, x, z, w, d) => {
        colliders.push({ id, type, minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
    };
    group.userData.gardenLights = [];
    group.userData.disposableMaterials = disposableMaterials;
    group.userData.colliders = colliders;

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), materials.ground);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(centerX, -0.02, centerZ);
    ground.receiveShadow = true;
    group.add(ground);

    const path = new THREE.Mesh(new THREE.PlaneGeometry(3.2, depth), materials.darkWood);
    path.rotation.x = -Math.PI / 2;
    path.position.set(0, 0.012, centerZ);
    path.receiveShadow = true;
    group.add(path);
    const slabCount = Math.max(4, Math.floor(depth / 1.8));
    for (let index = 0; index < slabCount; index += 1) {
        const z = room.minZ + 0.9 + index * ((depth - 1.8) / Math.max(1, slabCount - 1));
        addBox(group, materials.wall, (random() - 0.5) * 0.18, 0.025, z, 2.75, 0.055, 1.25, false);
    }
    [-1.78, 1.78].forEach((x) => addBox(group, materials.wall, x, 0.08, centerZ, 0.16, 0.16, depth, false));

    const waterMaterial = materials.glass.clone();
    waterMaterial.emissive = new THREE.Color(0x142b3a);
    waterMaterial.emissiveIntensity = 0.3;
    disposableMaterials.push(waterMaterial);
    group.userData.waterMaterial = waterMaterial;
    const puddles = [];
    for (let index = 0; index < 18; index += 1) {
        const puddle = new THREE.Mesh(new THREE.CircleGeometry(0.45 + random() * 1.15, 18), waterMaterial);
        puddle.rotation.x = -Math.PI / 2;
        puddle.scale.y = 0.35 + random() * 0.35;
        puddle.position.set(room.minX + 3 + random() * (width - 6), 0.032, room.minZ + 1 + random() * (depth - 2));
        puddles.push(puddle);
        group.add(puddle);
    }
    group.userData.puddles = puddles;

    WALLS.filter((wall) => wall.room === room.id).forEach((wall) => {
        const length = wall.end - wall.start;
        const count = Math.ceil(length / 1.8);
        for (let index = 0; index <= count; index += 1) {
            const amount = index / count;
            const along = wall.start + amount * length;
            const x = wall.axis === "x" ? along : wall.fixed;
            const z = wall.axis === "x" ? wall.fixed : along;
            addBox(group, materials.darkWood, x, 1.05, z, wall.axis === "x" ? 0.16 : 0.42, 2.1, wall.axis === "x" ? 0.42 : 0.16);
        }
        for (let height = 0.45; height < 2; height += 0.38) {
            if (wall.axis === "x") addBox(group, materials.wood, (wall.start + wall.end) / 2, height, wall.fixed, length, 0.13, 0.12, false);
            else addBox(group, materials.wood, wall.fixed, height, (wall.start + wall.end) / 2, 0.12, 0.13, length, false);
        }
    });

    FURNITURE.filter((item) => item.room === room.id && item.kind === "tree").forEach((item) => {
        const tree = new THREE.Group();
        tree.position.set(item.x, 0, item.z);
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, item.h * 0.72, 7), materials.darkWood);
        trunk.position.y = item.h * 0.36;
        trunk.castShadow = true;
        tree.add(trunk);
        for (let tier = 0; tier < 4; tier += 1) {
            const crown = new THREE.Mesh(new THREE.ConeGeometry(1.8 - tier * 0.25, 2.8, 8), materials.leaf);
            crown.position.y = item.h * 0.48 + tier * 1.15;
            crown.rotation.y = tier * 0.7;
            crown.castShadow = true;
            tree.add(crown);
        }
        tree.userData.phase = random() * Math.PI * 2;
        movingTrees.push(tree);
        group.add(tree);
    });

    for (let index = 0; index < 26; index += 1) {
        const side = index % 2 === 0 ? -1 : 1;
        const bushGroup = new THREE.Group();
        bushGroup.position.set(side * (6 + random() * (width / 2 - 7)), 0, room.minZ + 1 + random() * (depth - 2));
        const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55 + random() * 0.65, 1), materials.leaf);
        bush.scale.set(1.4, 0.75, 1);
        bush.position.y = 0.35;
        bush.castShadow = true;
        bushGroup.add(bush);
        bushGroup.userData.phase = random() * Math.PI * 2;
        movingBushes.push(bushGroup);
        group.add(bushGroup);
    }

    for (let index = 0; index < 120; index += 1) {
        const side = index % 2 === 0 ? -1 : 1;
        const grass = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.35 + random() * 0.35, 3), materials.leaf);
        grass.position.set(side * (4.3 + random() * (width / 2 - 5)), 0.22, room.minZ + 0.5 + random() * (depth - 1));
        grass.rotation.z = (random() - 0.5) * 0.35;
        grass.userData.phase = random() * Math.PI * 2;
        grass.userData.baseRotation = grass.rotation.z;
        movingGrass.push(grass);
        group.add(grass);
    }

    const bedCount = depth > 12 ? 8 : 4;
    for (let index = 0; index < bedCount; index += 1) {
        const side = index % 2 === 0 ? -1 : 1;
        const row = Math.floor(index / 2);
        addFlowerBed(group, side * (5.4 + (row % 2) * 1.4), room.minZ + 2.4 + row * ((depth - 4.8) / Math.max(1, Math.ceil(bedCount / 2) - 1)), random, materials, addCollider);
    }

    for (let index = 0; index < 7; index += 1) {
        const x = room.minX + 1.5 + random() * (width - 3);
        const z = index % 2 === 0 ? room.minZ + 0.8 : room.maxZ - 0.8;
        const tree = createDeadTree(x, z, 4.5 + random() * 3.5, random, materials);
        addCollider(`dead-tree-${room.id}-${index}`, "tree", x, z, 0.7, 0.7);
        movingTrees.push(tree);
        group.add(tree);
    }
    for (let index = 0; index < 16; index += 1) {
        const side = index % 2 === 0 ? -1 : 1;
        const x = side * (width / 2 - 0.8);
        const z = room.minZ + random() * depth;
        const tree = createDeadTree(x, z, 5 + random() * 4, random, materials);
        addCollider(`dead-tree-${room.id}-edge-${index}`, "tree", x, z, 0.7, 0.7);
        tree.scale.setScalar(0.8 + random() * 0.4);
        movingTrees.push(tree);
        group.add(tree);
    }

    if (depth > 12) {
        const fountain = new THREE.Group();
        fountain.position.set(8.5, 0, centerZ + 1);
        addCollider(`fountain-${room.id}`, "fountain", 8.5, centerZ + 1, 3.6, 3.6);
        addCylinder(fountain, materials.wall, 1.65, 1.8, 0.42, 0, 0.21, 0, 18);
        const water = new THREE.Mesh(new THREE.CircleGeometry(1.48, 24), waterMaterial);
        water.rotation.x = -Math.PI / 2;
        water.position.y = 0.44;
        fountain.add(water);
        addCylinder(fountain, materials.wall, 0.22, 0.4, 1.5, 0, 1.15, 0, 10);
        addCylinder(fountain, materials.wall, 0.8, 0.28, 0.25, 0, 1.85, 0, 14);
        const upperWater = new THREE.Mesh(new THREE.CircleGeometry(0.7, 18), waterMaterial);
        upperWater.rotation.x = -Math.PI / 2;
        upperWater.position.y = 1.99;
        fountain.add(upperWater);
        const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.09, 1.35, 7), waterMaterial);
        stream.position.y = 2.62;
        fountain.add(stream);
        group.add(fountain);
        [-7.5, 7.5].forEach((x) => {
            addBench(group, x, centerZ - 3.2, x < 0 ? Math.PI / 2 : -Math.PI / 2, materials, addCollider);
            addBench(group, x, centerZ + 3.4, x < 0 ? Math.PI / 2 : -Math.PI / 2, materials, addCollider);
        });
        addStatue(group, -5.2, room.maxZ - 2.1, materials, addCollider);
        addStatue(group, 5.2, room.maxZ - 2.1, materials, addCollider);
        addGate(group, room.maxZ - 0.8, materials, addCollider);
        [-11, 11].forEach((x) => {
            addBrokenLamp(group, x, room.minZ + 3.5, x < 0 ? 0 : 1, materials, addCollider);
            addBrokenLamp(group, x, room.maxZ - 3.5, x < 0 ? 2 : 3, materials, addCollider);
        });
    }

    const lightningLight = new THREE.PointLight(0xc7ddff, 0, 30, 1.5);
    lightningLight.position.set(centerX, 7, centerZ);
    group.add(lightningLight);
    group.userData.lightningLight = lightningLight;

    const rainCount = 650;
    const rain = createRain(room, rainCount, rainMaterial);
    group.add(rain);
    const leaves = createParticles(room, 70, 0x8c8065, 0.09, room.minZ * 19 + 4);
    const mist = createParticles(room, 150, 0xb7b2a6, 1.7, room.minZ * 23 + 9);
    group.add(leaves, mist);
    disposableMaterials.push(leaves.material, mist.material);
    group.userData.rain = rain;
    group.userData.leaves = leaves;
    group.userData.mist = mist;
    group.userData.trees = movingTrees;
    group.userData.bushes = movingBushes;
    group.userData.grass = movingGrass;
    group.userData.weather = { wind: 0.55, rain: 1, lightning: 0 };
    colliders.forEach((collider) => { collider.floor = room.floor; });
    return rain;
}

function updateParticles(points, dt, time, wind, leaf) {
    const positions = points.geometry.attributes.position.array;
    const speeds = points.userData.speeds;
    const room = points.userData.room;
    for (let index = 0; index < speeds.length; index += 1) {
        const offset = index * 3;
        positions[offset] += dt * wind * (leaf ? 1.7 : 0.25);
        positions[offset + 2] += dt * wind * (leaf ? 0.55 : 0.12);
        positions[offset + 1] += dt * Math.sin(time * 1.3 + index) * (leaf ? 0.32 : 0.04);
        if (leaf) positions[offset + 1] -= dt * speeds[index] * 0.24;
        if (positions[offset] > room.maxX) positions[offset] -= room.maxX - room.minX;
        if (positions[offset] < room.minX) positions[offset] += room.maxX - room.minX;
        if (positions[offset + 2] > room.maxZ) positions[offset + 2] -= room.maxZ - room.minZ;
        if (positions[offset + 2] < room.minZ) positions[offset + 2] += room.maxZ - room.minZ;
        if (positions[offset + 1] < 0.08) positions[offset + 1] = leaf ? 5 + (index % 7) : 0.1;
        if (positions[offset + 1] > 7) positions[offset + 1] = 0.15;
    }
    points.geometry.attributes.position.needsUpdate = true;
}

export function updateOutdoorArea(group, dt, time, weather = {}) {
    const wind = Math.max(0, Math.min(1.4, Number(weather.wind) || 0.55));
    const rainStrength = Math.max(0.25, Math.min(1.5, Number(weather.rain) || 1));
    const lightning = Math.max(0, Math.min(1, Number(weather.lightning) || 0));
    group.userData.weather = { wind, rain: rainStrength, lightning };
    const rain = group.userData.rain;
    if (rain) {
        const positions = rain.geometry.attributes.position.array;
        const speeds = rain.userData.speeds;
        const room = rain.userData.room;
        for (let index = 0; index < speeds.length; index += 1) {
            const offset = index * 6;
            const fall = speeds[index] * dt * rainStrength;
            positions[offset + 1] -= fall;
            positions[offset + 4] -= fall;
            positions[offset] -= dt * (1.4 + wind * 3.8);
            positions[offset + 3] -= dt * (1.4 + wind * 3.8);
            positions[offset + 2] += dt * wind * 0.9;
            positions[offset + 5] += dt * wind * 0.9;
            if (positions[offset + 1] < 0) {
                positions[offset + 1] += 13;
                positions[offset + 4] += 13;
            }
            if (positions[offset] < room.minX) {
                positions[offset] += room.maxX - room.minX;
                positions[offset + 3] += room.maxX - room.minX;
            }
            if (positions[offset + 2] > room.maxZ) {
                positions[offset + 2] -= room.maxZ - room.minZ;
                positions[offset + 5] -= room.maxZ - room.minZ;
            }
        }
        rain.geometry.attributes.position.needsUpdate = true;
    }
    group.userData.trees?.forEach((tree) => {
        tree.rotation.z = Math.sin(time * 0.7 + tree.userData.phase) * (0.008 + wind * 0.018);
        tree.rotation.x = Math.cos(time * 0.43 + tree.userData.phase) * wind * 0.006;
    });
    group.userData.bushes?.forEach((bush) => {
        bush.rotation.z = Math.sin(time * 1.15 + bush.userData.phase) * (0.018 + wind * 0.035);
    });
    group.userData.grass?.forEach((grass) => {
        grass.rotation.z = grass.userData.baseRotation + Math.sin(time * 2.1 + grass.userData.phase) * (0.04 + wind * 0.13);
    });
    if (group.userData.leaves) updateParticles(group.userData.leaves, dt, time, wind, true);
    if (group.userData.mist) updateParticles(group.userData.mist, dt, time, wind, false);
    if (group.userData.waterMaterial) {
        group.userData.waterMaterial.emissiveIntensity = 0.3 + lightning * 3.2;
        group.userData.waterMaterial.roughness = 0.26 - lightning * 0.08;
    }
    if (group.userData.lightningLight) {
        group.userData.lightningLight.intensity = lightning * 18;
        group.userData.lightningLight.visible = lightning > 0.004;
    }
    group.userData.gardenLights?.forEach(({ light, phase, broken }) => {
        if (!light) return;
        const flicker = broken ? 0 : (Math.sin(time * 17 + phase) > 0.82 ? 0.12 : 0.7);
        light.intensity = flicker + lightning * 2.5;
    });
}

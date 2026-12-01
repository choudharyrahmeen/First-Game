import * as THREE from "../vendor/three.module.js";

export const JUMPSCARE_CATEGORIES = [
    "corridor",
    "door",
    "behind",
    "window",
    "mirror",
    "flashlight",
    "sound",
    "staircase",
    "room",
    "environmental"
];

const CATEGORY_COOLDOWNS = {
    corridor: 55,
    door: 65,
    behind: 70,
    window: 60,
    mirror: 75,
    flashlight: 80,
    sound: 55,
    staircase: 90,
    room: 70,
    environmental: 65
};

export class JumpScareManager {
    constructor(scene, camera, options = {}) {
        this.scene = scene;
        this.camera = camera;
        this.random = options.random || Math.random;
        this.onScare = options.onScare || (() => {});
        this.onTriggered = options.onTriggered || (() => {});
        this.globalCooldown = 0;
        this.cooldowns = new Map();
        this.active = [];
        this.direction = new THREE.Vector3();
        this.materials = {
            body: new THREE.MeshStandardMaterial({ color: 0x030304, roughness: 1 }),
            skin: new THREE.MeshStandardMaterial({
                color: 0xa79d89,
                roughness: 0.92,
                emissive: 0x191510,
                emissiveIntensity: 0.2
            }),
            eyes: new THREE.MeshBasicMaterial({ color: 0x010101 })
        };
    }

    canTrigger(category) {
        return JUMPSCARE_CATEGORIES.includes(category)
            && this.globalCooldown <= 0
            && (this.cooldowns.get(category) || 0) <= 0;
    }

    maybeTrigger(category, context = {}, chance = 0.25) {
        if (this.random() > chance) return null;
        return this.trigger(category, context);
    }

    trigger(category, context = {}) {
        if (!context.force && !this.canTrigger(category)) return null;
        const cameraPosition = this.camera.position;
        this.camera.getWorldDirection(this.direction);
        this.direction.y = 0;
        this.direction.normalize();
        const position = context.position
            ? new THREE.Vector3(context.position.x, context.position.y, context.position.z)
            : cameraPosition.clone().addScaledVector(this.direction, category === "flashlight" ? 0.85 : 2.4);
        position.y = Number.isFinite(context.footY)
            ? context.footY
            : Number.isFinite(context.baseY)
                ? context.baseY
                : cameraPosition.y - 1.65;

        if (category === "behind") {
            position.copy(cameraPosition).addScaledVector(this.direction, -1.65);
            position.y = cameraPosition.y - 1.65;
        } else if (category === "room" || category === "environmental") {
            position.add(new THREE.Vector3(-this.direction.z, 0, this.direction.x).multiplyScalar(category === "room" ? 2.1 : -1.3));
        } else if (category === "sound") {
            position.addScaledVector(this.direction, 1.4);
        }

        const duration = Number(context.duration) || (category === "flashlight" ? 0.2 : category === "environmental" ? 0.42 : 0.32);
        const group = this.createApparition(category);
        const to = position.clone();
        const from = to.clone();
        if (context.entrance === "window") from.z -= 2.8;
        else if (context.entrance === "below") from.y -= 1.6;
        else if (context.entrance === "behind") from.addScaledVector(this.direction, -2.8);
        else if (context.entrance === "door") from.add(new THREE.Vector3(-this.direction.z, 0, this.direction.x).multiplyScalar(2.2));
        group.position.copy(from);
        group.lookAt(cameraPosition.x, from.y + 1.4, cameraPosition.z);
        const scale = category === "flashlight" || category === "environmental" ? 1.35 : 1;
        group.scale.setScalar(scale);
        this.scene.add(group);
        this.active.push({
            category,
            group,
            age: 0,
            duration,
            scale,
            from,
            to,
            motion: context.motion || "glide"
        });

        this.globalCooldown = 16;
        this.cooldowns.set(category, CATEGORY_COOLDOWNS[category]);
        const event = {
            type: "jumpscare",
            category,
            intensity: context.intensity || 1,
            source: context.source || "triggered",
            position: position.clone()
        };
        this.onTriggered(event);
        this.onScare(event);
        return event;
    }

    createApparition(category) {
        const group = new THREE.Group();
        const body = new THREE.Mesh(new THREE.ConeGeometry(0.43, 1.65, 7), this.materials.body);
        body.position.y = 1.02;
        group.add(body);
        const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.46, 8, 6), this.materials.body);
        shoulders.scale.set(1.2, 0.45, 0.55);
        shoulders.position.y = 1.67;
        group.add(shoulders);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 10, 8), this.materials.skin);
        head.scale.set(0.82, 1.32, 0.78);
        head.position.set(0, 2.08, 0.02);
        group.add(head);
        [-1, 1].forEach((side) => {
            const eye = new THREE.Mesh(new THREE.SphereGeometry(0.047, 6, 5), this.materials.eyes);
            eye.position.set(side * 0.095, 2.13, 0.225);
            group.add(eye);
            const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 1.35, 6), this.materials.body);
            arm.position.set(side * 0.5, 1.08, 0.03);
            arm.rotation.z = side * (category === "environmental" ? 0.55 : 0.16);
            group.add(arm);
        });
        const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.035, 0.025), this.materials.eyes);
        mouth.position.set(0, 1.98, 0.225);
        group.add(mouth);
        if (category === "window") group.scale.set(0.8, 0.8, 0.8);
        return group;
    }

    update(dt) {
        this.globalCooldown = Math.max(0, this.globalCooldown - dt);
        this.cooldowns.forEach((value, category) => {
            this.cooldowns.set(category, Math.max(0, value - dt));
        });
        for (let index = this.active.length - 1; index >= 0; index -= 1) {
            const effect = this.active[index];
            effect.age += dt;
            const remaining = Math.max(0, 1 - effect.age / effect.duration);
            const progress = Math.min(1, effect.age / effect.duration);
            const smooth = progress * progress * (3 - 2 * progress);
            effect.group.position.lerpVectors(effect.from, effect.to, smooth);
            if (effect.motion === "lurch") effect.group.position.y += Math.abs(Math.sin(effect.age * 5.5)) * 0.14;
            else if (effect.motion === "crawl") {
                effect.group.position.y += Math.sin(effect.age * 4) * 0.05;
                effect.group.rotation.x = Math.sin(effect.age * 3.2) * 0.13;
            } else if (effect.motion === "rise") effect.group.position.y += Math.sin(progress * Math.PI) * 0.25;
            effect.group.lookAt(this.camera.position.x, effect.group.position.y + 1.4, this.camera.position.z);
            const pulse = 1 + Math.sin(effect.age * 55) * 0.055;
            const vanish = progress > 0.86 ? remaining / 0.14 : 1;
            effect.group.scale.setScalar(effect.scale * pulse * (0.75 + remaining * 0.25) * vanish);
            if (effect.age >= effect.duration) {
                this.scene.remove(effect.group);
                effect.group.traverse((object) => object.geometry?.dispose());
                this.active.splice(index, 1);
            }
        }
    }

    clear() {
        this.active.forEach((effect) => {
            this.scene.remove(effect.group);
            effect.group.traverse((object) => object.geometry?.dispose());
        });
        this.active.length = 0;
        this.globalCooldown = 0;
        this.cooldowns.clear();
    }

    dispose() {
        this.clear();
        Object.values(this.materials).forEach((material) => material.dispose());
    }
}

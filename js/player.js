import * as THREE from "../vendor/three.module.js";
import { getDifficulty } from "./difficulty.js";
import { ROOMS } from "./room-data.js";

export class PlayerController {
    constructor(camera, world, settings, callbacks = {}) {
        this.camera = camera;
        this.world = world;
        this.settings = settings;
        this.callbacks = {
            onFootstep: () => {},
            onBreath: () => {},
            onExhausted: () => {},
            ...callbacks
        };
        this.keys = new Set();
        this.velocity = new THREE.Vector3();
        this.forward = new THREE.Vector3();
        this.yaw = 0;
        this.pitch = 0;
        this.height = 1.65;
        this.floorBaseY = 0;
        this.stairTraversal = null;
        this.bobTime = 0;
        this.stepDistance = 0;
        this.enabled = false;
        this.pointerLocked = false;
        this.crouched = false;
        this.sprinting = false;
        this.moving = false;
        this.hidden = false;
        this.hidingSpotId = null;
        this.stamina = 100;
        this.exhausted = false;
        this.recoveryDelay = 0;
        this.breathTimer = 3.5;
        this.touchMode = settings.touch === true;
        this.touchMove = { x: 0, y: 0 };
        this.touchSprint = false;
        this.touchCrouch = false;
        this.abort = new AbortController();
        this.camera.rotation.order = "YXZ";

        document.addEventListener("mousemove", (event) => {
            if (!this.enabled || !this.pointerLocked) return;
            const scale = 0.002 * this.settings.sensitivity;
            this.yaw -= event.movementX * scale;
            this.pitch -= event.movementY * scale;
            this.pitch = Math.max(-1.38, Math.min(1.38, this.pitch));
            this.applyRotation();
        }, { signal: this.abort.signal });

        document.addEventListener("keydown", (event) => {
            if (!this.enabled) return;
            if (["KeyW", "KeyA", "KeyS", "KeyD", "ShiftLeft", "ShiftRight", "ControlLeft", "ControlRight", "KeyC"].includes(event.code)) {
                this.keys.add(event.code);
                if (event.code === "KeyC" || event.code.startsWith("Control")) event.preventDefault();
            }
        }, { signal: this.abort.signal });

        document.addEventListener("keyup", (event) => {
            this.keys.delete(event.code);
        }, { signal: this.abort.signal });

        window.addEventListener("blur", () => this.keys.clear(), { signal: this.abort.signal });
    }

    applySettings(settings) {
        this.settings = settings;
        this.touchMode = settings.touch === true;
    }

    setTouchMode(enabled) {
        this.touchMode = enabled;
        this.clearTouchInput();
        if (!enabled) this.pointerLocked = false;
    }

    setTouchMove(x, y) {
        this.touchMove.x = Math.max(-1, Math.min(1, x));
        this.touchMove.y = Math.max(-1, Math.min(1, y));
    }

    setTouchSprint(active) {
        this.touchSprint = active;
    }

    setTouchCrouch(active) {
        this.touchCrouch = active;
    }

    addLook(deltaX, deltaY) {
        if (!this.enabled || !this.touchMode) return;
        const scale = 0.004 * this.settings.sensitivity;
        this.yaw -= deltaX * scale;
        this.pitch -= deltaY * scale;
        this.pitch = Math.max(-1.38, Math.min(1.38, this.pitch));
        this.applyRotation();
    }

    clearTouchInput() {
        this.touchMove.x = 0;
        this.touchMove.y = 0;
        this.touchSprint = false;
        this.touchCrouch = false;
    }

    setEnabled(enabled) {
        this.enabled = enabled;
        if (!enabled) {
            this.keys.clear();
            this.clearTouchInput();
            this.velocity.set(0, 0, 0);
            this.sprinting = false;
        }
    }

    setPointerLocked(locked) {
        this.pointerLocked = locked;
        if (!locked) this.keys.clear();
    }

    setHidden(hidden, spotId = null) {
        this.hidden = hidden;
        this.hidingSpotId = hidden ? spotId : null;
        this.keys.clear();
        this.clearTouchInput();
        this.velocity.set(0, 0, 0);
        this.sprinting = false;
        this.moving = false;
    }

    applyRotation() {
        this.camera.rotation.y = this.yaw;
        this.camera.rotation.x = this.pitch;
    }

    restore(save) {
        this.stairTraversal = null;
        this.floorBaseY = ROOMS[save.player.room]?.baseY || 0;
        this.camera.position.set(...save.player.position);
        this.yaw = save.player.yaw;
        this.pitch = save.player.pitch;
        this.height = Math.max(0.8, this.camera.position.y - this.floorBaseY);
        this.velocity.set(0, 0, 0);
        this.bobTime = 0;
        this.stepDistance = 0;
        this.setHidden(Boolean(save.hiding), save.hiding?.spotId || null);
        this.stamina = save.player.stamina ?? 100;
        this.exhausted = this.stamina <= 0;
        this.recoveryDelay = 0;
        this.breathTimer = 3.5;
        this.applyRotation();
    }

    reset(checkpoint) {
        this.stairTraversal = null;
        this.floorBaseY = ROOMS[checkpoint.room]?.baseY || 0;
        this.camera.position.set(...checkpoint.position);
        this.yaw = checkpoint.yaw;
        this.pitch = 0;
        this.height = 1.65;
        this.camera.position.y = this.floorBaseY + this.height;
        this.velocity.set(0, 0, 0);
        this.setHidden(false);
        this.keys.clear();
        this.clearTouchInput();
        this.stamina = 100;
        this.exhausted = false;
        this.recoveryDelay = 0;
        this.sprinting = false;
        this.applyRotation();
    }

    teleport(position, yaw = this.yaw, room = null) {
        this.stairTraversal = null;
        this.floorBaseY = room ? ROOMS[room]?.baseY || 0 : position[1] - this.height;
        this.camera.position.set(...position);
        this.yaw = yaw;
        this.height = 1.65;
        this.camera.position.y = this.floorBaseY + this.height;
        this.velocity.set(0, 0, 0);
        this.setHidden(false);
        this.applyRotation();
    }

    beginStairTraversal(stair, onComplete = () => {}) {
        if (this.stairTraversal) return false;
        this.keys.clear();
        this.clearTouchInput();
        this.velocity.set(0, 0, 0);
        const from = this.camera.position.clone();
        const mid = new THREE.Vector3(...stair.position);
        const to = new THREE.Vector3(...stair.targetPosition);
        this.stairTraversal = {
            from,
            mid,
            to,
            firstLength: from.distanceTo(mid),
            secondLength: mid.distanceTo(to),
            fromYaw: this.yaw,
            toYaw: stair.targetYaw ?? this.yaw,
            elapsed: 0,
            duration: 1.45,
            room: stair.targetRoom,
            onComplete
        };
        return true;
    }

    getForward(target = new THREE.Vector3()) {
        this.camera.getWorldDirection(target);
        target.y = 0;
        if (target.lengthSq() < 0.001) target.set(0, 0, -1);
        return target.normalize();
    }

    update(dt) {
        if (this.stairTraversal) {
            const traversal = this.stairTraversal;
            traversal.elapsed += dt;
            const amount = Math.min(1, traversal.elapsed / traversal.duration);
            const smooth = amount * amount * (3 - 2 * amount);
            const totalLength = traversal.firstLength + traversal.secondLength;
            const traveled = smooth * totalLength;
            if (traversal.firstLength > 0 && traveled <= traversal.firstLength) {
                this.camera.position.lerpVectors(traversal.from, traversal.mid, traveled / traversal.firstLength);
            } else if (traversal.secondLength > 0) {
                const progress = (traveled - traversal.firstLength) / traversal.secondLength;
                this.camera.position.lerpVectors(traversal.mid, traversal.to, Math.min(1, progress));
            } else {
                this.camera.position.copy(traversal.to);
            }
            this.yaw = traversal.fromYaw + (traversal.toYaw - traversal.fromYaw) * smooth;
            this.pitch *= 1 - Math.min(1, dt * 4);
            this.applyRotation();
            if (amount >= 1) {
                this.stairTraversal = null;
                this.floorBaseY = ROOMS[traversal.room]?.baseY || traversal.to.y - 1.65;
                this.height = 1.65;
                this.camera.position.copy(traversal.to);
                traversal.onComplete();
            }
            return;
        }
        if (!this.enabled || this.hidden) return;
        const forwardInput = (this.keys.has("KeyW") ? 1 : 0) - (this.keys.has("KeyS") ? 1 : 0) + this.touchMove.y;
        const rightInput = (this.keys.has("KeyD") ? 1 : 0) - (this.keys.has("KeyA") ? 1 : 0) + this.touchMove.x;
        const inputLength = Math.hypot(forwardInput, rightInput);
        this.crouched = this.keys.has("ControlLeft") || this.keys.has("ControlRight") || this.keys.has("KeyC") || this.touchCrouch;
        const sprintRequested = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight") || this.touchSprint;
        const profile = getDifficulty(this.settings.difficulty);
        this.sprinting = !this.crouched && inputLength > 0 && sprintRequested && !this.exhausted && this.stamina > 0;
        if (this.sprinting) {
            this.recoveryDelay = 0;
            this.stamina = Math.max(0, this.stamina - dt * 12 * profile.staminaDrain);
            if (this.stamina <= 0) {
                this.exhausted = true;
                this.sprinting = false;
                this.recoveryDelay = 1.25;
                this.callbacks.onExhausted();
            }
        } else {
            if (this.exhausted) {
                this.recoveryDelay = Math.max(0, this.recoveryDelay - dt);
                if (this.recoveryDelay === 0) this.stamina = Math.min(100, this.stamina + dt * 14 * profile.staminaRecovery);
            } else {
                this.stamina = Math.min(100, this.stamina + dt * 9 * profile.staminaRecovery);
            }
            if (this.exhausted && this.stamina >= 24) {
                this.exhausted = false;
                this.recoveryDelay = 0;
            }
        }
        const speed = this.crouched ? 1.55 : this.sprinting ? profile.sprintSpeed : this.exhausted ? 2.95 : 3.15;
        const forwardX = -Math.sin(this.yaw);
        const forwardZ = -Math.cos(this.yaw);
        const rightX = Math.cos(this.yaw);
        const rightZ = -Math.sin(this.yaw);
        const normalizedForward = inputLength > 0 ? forwardInput / inputLength : 0;
        const normalizedRight = inputLength > 0 ? rightInput / inputLength : 0;
        const targetX = (forwardX * normalizedForward + rightX * normalizedRight) * speed;
        const targetZ = (forwardZ * normalizedForward + rightZ * normalizedRight) * speed;
        const smoothing = 1 - Math.exp(-dt * 12);
        this.velocity.x += (targetX - this.velocity.x) * smoothing;
        this.velocity.z += (targetZ - this.velocity.z) * smoothing;

        const previousX = this.camera.position.x;
        const previousZ = this.camera.position.z;
        this.world.resolveMovement(this.camera.position, this.velocity.x * dt, this.velocity.z * dt, 0.28);
        const movedX = this.camera.position.x - previousX;
        const movedZ = this.camera.position.z - previousZ;
        const distance = Math.hypot(movedX, movedZ);
        this.moving = distance > 0.001;
        if (this.moving) {
            this.bobTime += dt * (this.sprinting ? 12 : this.crouched ? 5 : 8);
            this.stepDistance += distance;
            const stepThreshold = this.crouched ? 0.95 : this.sprinting ? 1.25 : 0.78;
            if (this.stepDistance >= stepThreshold) {
                this.stepDistance = 0;
                this.callbacks.onFootstep(this.sprinting, this.crouched);
            }
        } else {
            this.stepDistance = Math.min(this.stepDistance, 0.35);
        }

        const targetHeight = this.crouched ? 1.03 : 1.65;
        this.height += (targetHeight - this.height) * (1 - Math.exp(-dt * 9));
        const bobAmount = this.moving ? (this.crouched ? 0.012 : this.sprinting ? 0.055 : 0.032) : 0;
        this.camera.position.y = this.floorBaseY + this.height + Math.sin(this.bobTime) * bobAmount;
        this.breathTimer -= dt * (this.sprinting ? 1.5 : this.exhausted ? 0.85 : this.moving ? 0.35 : 0.16);
        if (this.breathTimer <= 0) {
            this.callbacks.onBreath(this.sprinting ? 0.9 : this.exhausted ? 0.75 : 0.22);
            this.breathTimer = this.sprinting ? 2.1 : this.exhausted ? 1.5 : 5.5;
        }
        this.applyRotation();
    }

    snapshot() {
        return {
            position: this.camera.position.toArray(),
            yaw: this.yaw,
            pitch: this.pitch,
            stamina: this.stamina,
            sprinting: this.sprinting,
            crouched: this.crouched
        };
    }

    dispose() {
        this.abort.abort();
        this.keys.clear();
    }
}

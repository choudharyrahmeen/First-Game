import * as THREE from "../vendor/three.module.js";
import { CreatureModel } from "./creature-model.js";
import { getDifficulty, normalizeDifficulty } from "./difficulty.js";
import { DOORS, ENEMY_STATES, HIDING_SPOTS, NAV_EDGES, NAV_NODES, ROOMS, getFloorBaseY, getFloorForY, getRoomAt } from "./room-data.js";

const nodeEyeY = (point) => point[2] ?? 1.65;
const nodeFootY = (point) => nodeEyeY(point) - 1.65;
const soundFootY = (position, fallback = 0) => Number.isFinite(position.y)
    ? getFloorBaseY(getFloorForY(position.y))
    : getFloorBaseY(getFloorForY(fallback + 1.65));
const roomDoorMap = {
    corridor: "corridorDoor",
    study: "studyDoor",
    living: "livingDoor",
    bedroom: "bedroomDoor",
    cellar: "cellarDoor",
    kitchen: "kitchenDoor",
    archive: "archiveDoor",
    storage: "storageDoor",
    guestRoom: "guestRoomDoor",
    garage: "garageDoor",
    backYard: "garageExit",
    portraitGallery: "galleryDoor",
    upperNursery: "upperNurseryDoor",
    upperSuite: "upperSuiteDoor",
    upperBathroom: "upperBathroomDoor",
    upperCorridor: "upperCorridorDoor",
    linenRoom: "linenDoor",
    atticGallery: "atticGalleryDoor",
    observatory: "observatoryDoor",
    atticBedroom: "atticBedroomDoor",
    thirdBathroom: "thirdBathroomDoor",
    frontYard: "exitDoor"
};

export class Enemy {
    constructor(scene, world, audio, callbacks = {}, options = {}) {
        this.scene = scene;
        this.world = world;
        this.audio = audio;
        this.callbacks = {
            onCatch: () => {},
            onStateChange: () => {},
            onWarning: () => {},
            onMonsterSound: () => {},
            ...callbacks
        };
        this.difficulty = normalizeDifficulty(options.difficulty);
        this.graphics = options.graphics || "medium";
        this.group = new THREE.Group();
        this.position = this.group.position;
        this.position.set(-11, 0, -2);
        this.yaw = 0;
        this.state = "patrol";
        this.patrolIndex = 0;
        this.path = [];
        this.pathIndex = 0;
        this.repathTimer = 0;
        this.decisionTimer = 0;
        this.searchTimer = 0;
        this.returnTimer = 0;
        this.lostTimer = 0;
        this.lastKnown = null;
        this.active = false;
        this.enabled = false;
        this.time = 0;
        this.creatureSoundTimer = 2;
        this.moving = false;
        this.awareness = 0;
        this.alerted = false;
        this.burstTell = 0;
        this.burstRemaining = 0;
        this.burstCooldown = 5;
        this.hearingTimer = 0;
        this.hidingCheckTimer = 0;
        this.hidingTarget = null;
        this.hidingTimer = 0;
        this.checkedHidingSpots = new Set();
        this.sightDirection = new THREE.Vector3();
        this.toEnemy = new THREE.Vector3();
        this.buildModel();
        scene.add(this.group);
    }

    buildModel() {
        this.model = new CreatureModel(this.group, { graphics: this.graphics });
    }

    setEnabled(enabled) {
        this.enabled = enabled;
    }

    setDifficulty(difficulty) {
        this.difficulty = normalizeDifficulty(difficulty);
    }

    get profile() {
        return getDifficulty(this.difficulty);
    }

    activate() {
        this.active = true;
    }

    restore(save) {
        if (!save) return;
        this.position.set(...save.position);
        this.yaw = save.yaw;
        this.state = ENEMY_STATES.includes(save.state) ? save.state : "patrol";
        this.patrolIndex = save.patrolIndex || 0;
        this.lastKnown = save.lastKnown ? new THREE.Vector3(...save.lastKnown) : null;
        this.awareness = Number.isFinite(save.awareness) ? Math.max(0, Math.min(1, save.awareness)) : 0;
        this.alerted = this.awareness > 0.4;
        this.active = save.active === true || ["chase", "attack", "search", "investigate", "detect", "suspicious", "lost", "return"].includes(this.state);
        this.path = [];
        this.pathIndex = 0;
        this.hearingTimer = 0;
        this.hidingCheckTimer = 0;
        this.hidingTarget = null;
        this.hidingTimer = 0;
        this.checkedHidingSpots.clear();
        this.group.rotation.y = this.yaw;
    }

    reset(position = [-11, 0, -2]) {
        this.position.set(...position);
        this.yaw = 0;
        this.state = "patrol";
        this.patrolIndex = 0;
        this.path = [];
        this.pathIndex = 0;
        this.lastKnown = null;
        this.lostTimer = 0;
        this.searchTimer = 0;
        this.returnTimer = 0;
        this.repathTimer = 0;
        this.awareness = 0;
        this.alerted = false;
        this.burstTell = 0;
        this.burstRemaining = 0;
        this.burstCooldown = 5;
        this.hearingTimer = 0;
        this.hidingCheckTimer = 0;
        this.hidingTarget = null;
        this.hidingTimer = 0;
        this.checkedHidingSpots.clear();
        this.active = false;
        this.group.rotation.y = 0;
    }

    isNodeAccessible(id) {
        const point = NAV_NODES[id];
        if (!point) return false;
        const room = getRoomAt(point[0], point[1], nodeEyeY(point));
        const doorId = roomDoorMap[room];
        return !doorId || this.world.doorStates[doorId]?.unlocked !== false;
    }

    nearestNode(position, accessibleOnly = true) {
        let nearest = null;
        let nearestDistance = Infinity;
        Object.entries(NAV_NODES).forEach(([id, point]) => {
            if (accessibleOnly && !this.isNodeAccessible(id)) return;
            const distance = Math.hypot(point[0] - position.x, nodeFootY(point) - position.y, point[1] - position.z);
            if (distance < nearestDistance) {
                nearest = id;
                nearestDistance = distance;
            }
        });
        return nearest;
    }

    findPath(startId, endId) {
        if (!startId || !endId) return [];
        const open = new Set([startId]);
        const cameFrom = new Map();
        const cost = new Map([[startId, 0]]);
        const estimate = new Map([[startId, Math.hypot(
            NAV_NODES[startId][0] - NAV_NODES[endId][0],
            nodeFootY(NAV_NODES[startId]) - nodeFootY(NAV_NODES[endId]),
            NAV_NODES[startId][1] - NAV_NODES[endId][1]
        )]]);
        while (open.size) {
            let current = null;
            let currentScore = Infinity;
            open.forEach((id) => {
                const score = (cost.get(id) ?? Infinity) + (estimate.get(id) ?? 0);
                if (score < currentScore) {
                    current = id;
                    currentScore = score;
                }
            });
            if (current === endId) {
                const path = [current];
                while (cameFrom.has(current)) {
                    current = cameFrom.get(current);
                    path.unshift(current);
                }
                return path;
            }
            open.delete(current);
            NAV_EDGES.filter((edge) => edge[0] === current || edge[1] === current).forEach((edge) => {
                const next = edge[0] === current ? edge[1] : edge[0];
                if (!this.isNodeAccessible(next)) return;
                if (edge[2] && this.world.doorStates[edge[2]] && !this.world.doorStates[edge[2]].unlocked) return;
                const newCost = (cost.get(current) ?? Infinity) + Math.hypot(
                    NAV_NODES[current][0] - NAV_NODES[next][0],
                    nodeFootY(NAV_NODES[current]) - nodeFootY(NAV_NODES[next]),
                    NAV_NODES[current][1] - NAV_NODES[next][1]
                );
                if (newCost < (cost.get(next) ?? Infinity)) {
                    cameFrom.set(next, current);
                    cost.set(next, newCost);
                    estimate.set(next, Math.hypot(
                        NAV_NODES[next][0] - NAV_NODES[endId][0],
                        nodeFootY(NAV_NODES[next]) - nodeFootY(NAV_NODES[endId]),
                        NAV_NODES[next][1] - NAV_NODES[endId][1]
                    ));
                    open.add(next);
                }
            });
        }
        return [];
    }

    setPathTo(target) {
        const start = this.nearestNode(this.position);
        const end = this.nearestNode(target);
        this.path = this.findPath(start, end);
        this.pathIndex = this.path.length > 1 ? 1 : 0;
        this.repathTimer = this.state === "chase" ? 0.45 : 0.9;
    }

    pathComplete() {
        return !this.path.length || this.pathIndex >= this.path.length;
    }

    choosePatrolTarget() {
        const accessible = Object.keys(NAV_NODES).filter((id) => this.isNodeAccessible(id));
        const sameFloor = accessible.filter((id) => Math.abs(nodeFootY(NAV_NODES[id]) - this.position.y) < 1);
        const choices = sameFloor.length ? sameFloor : accessible;
        if (!choices.length) return;
        let index = Math.floor(Math.random() * choices.length);
        if (choices[index] === this.path[this.pathIndex] && choices.length > 1) {
            index = (index + 1) % choices.length;
        }
        this.patrolIndex = index;
        const point = NAV_NODES[choices[index]];
        this.setPathTo(new THREE.Vector3(point[0], nodeFootY(point), point[1]));
    }

    setState(state) {
        if (this.state === state) return;
        this.state = state;
        if (state === "chase") {
            this.hearingTimer = 0;
            this.lostTimer = 0;
        }
        if (state === "lost") this.lostTimer = 0;
        if (state === "search" && this.searchTimer <= 0) this.searchTimer = this.profile.searchTime;
        if (state === "return") {
            this.returnTimer = 8;
            const nodeId = this.nearestNode(this.position);
            const point = nodeId ? NAV_NODES[nodeId] : null;
            if (point) this.setPathTo(new THREE.Vector3(point[0], nodeFootY(point), point[1]));
        }
        if (state === "idle" || state === "patrol") {
            this.checkedHidingSpots.clear();
            this.hidingTarget = null;
            this.hidingTimer = 0;
            this.hidingCheckTimer = 0;
        }
        this.callbacks.onStateChange(state);
    }

    canSeePlayer(player, flashlightOn = false) {
        if (player.hidden) return false;
        const dx = player.camera.position.x - this.position.x;
        const dz = player.camera.position.z - this.position.z;
        const dy = player.camera.position.y - (this.position.y + 1.5);
        const horizontalDistance = Math.hypot(dx, dz);
        const distance = Math.hypot(dx, dy, dz);
        if (Math.abs(dy) > 2.2) return false;
        const baseRange = this.active ? 8.5 : 2.8;
        const lightRange = flashlightOn ? 5.5 : -2.2;
        const range = (baseRange + lightRange + (player.sprinting ? 4.5 : player.crouched ? -2 : 0)) * this.profile.detection;
        if (distance > range) return false;
        if (!this.world.hasLineOfSight(
            this.position.x,
            this.position.z,
            player.camera.position.x,
            player.camera.position.z,
            this.position.y + 1.5,
            player.camera.position.y
        )) return false;
        const length = horizontalDistance || 1;
        const facingX = -Math.sin(this.yaw);
        const facingZ = -Math.cos(this.yaw);
        const facing = (dx * facingX + dz * facingZ) / length;
        let exposed = false;
        if (flashlightOn && distance < 11 * this.profile.detection) {
            player.camera.getWorldDirection(this.sightDirection);
            this.toEnemy.set(this.position.x - player.camera.position.x, 0, this.position.z - player.camera.position.z).normalize();
            exposed = this.sightDirection.x * this.toEnemy.x + this.sightDirection.z * this.toEnemy.z > 0.78;
        }
        return facing > this.profile.fov || exposed || distance < 2.6;
    }

    followPath(dt, speed) {
        if (this.pathComplete()) return false;
        const nodeId = this.path[this.pathIndex];
        if (!nodeId) return false;
        const point = NAV_NODES[nodeId];
        const dx = point[0] - this.position.x;
        const dy = nodeFootY(point) - this.position.y;
        const dz = point[1] - this.position.z;
        const distance = Math.hypot(dx, dy, dz);
        if (distance < 0.32) {
            this.pathIndex += 1;
            return !this.pathComplete();
        }
        const step = speed * dt;
        this.position.y += dy / distance * step;
        if (Math.hypot(dx, dz) > 0.01) {
            const directionX = dx / Math.hypot(dx, dz);
            const directionZ = dz / Math.hypot(dx, dz);
            this.world.resolveMovement(this.position, directionX * step, directionZ * step, 0.32);
            this.yaw = Math.atan2(-directionX, -directionZ);
            this.group.rotation.y = this.yaw;
        }
        return true;
    }

    playMonsterSound(variant = "growl", player = null) {
        const distance = player
            ? Math.hypot(this.position.x - player.camera.position.x, this.position.y - player.camera.position.y, this.position.z - player.camera.position.z)
            : 5;
        this.audio.playCreature?.(distance, variant, this.position);
        this.model.triggerGesture(variant);
        this.callbacks.onMonsterSound(variant, distance);
    }

    reactToSound(position, intensity = 1, type = "sound") {
        if (!this.enabled || !this.active || !position) return false;
        const targetY = soundFootY(position, this.position.y);
        if (getFloorForY(targetY + 1.65) !== getFloorForY(this.position.y + 1.65)) return false;
        const distance = Math.hypot(position.x - this.position.x, targetY - this.position.y, position.z - this.position.z);
        const baseRadius = { drop: 11, door: 8, puzzle: 6, knock: 10, footstep: 5 }[type] || 6;
        const radius = baseRadius * Math.max(0.35, intensity) * this.profile.hearing;
        if (distance > radius) return false;
        this.lastKnown = new THREE.Vector3(position.x, targetY, position.z);
        if (this.state !== "chase" && this.state !== "attack") {
            if (this.state !== "search") this.setState("investigate");
            this.awareness = Math.max(this.awareness, Math.min(0.65, intensity * 0.55));
            this.decisionTimer = 4;
            this.setPathTo(this.lastKnown);
            if (intensity >= 0.65) this.callbacks.onWarning();
        } else if (this.state === "chase" && this.repathTimer <= 0) {
            this.setPathTo(this.lastKnown);
        }
        return true;
    }

    hearMovement(dt, player, distance) {
        if ((!player.moving && !player.sprinting) || player.hidden || ["chase", "attack", "detect"].includes(this.state)) return;
        if (getFloorForY(player.camera.position.y) !== getFloorForY(this.position.y + 1.65)) return;
        this.hearingTimer = Math.max(0, this.hearingTimer - dt);
        const radius = (player.sprinting ? 12 : player.crouched ? 1.5 : 3.6) * this.profile.hearing;
        if (this.hearingTimer > 0 || distance > radius) return;
        this.lastKnown ||= new THREE.Vector3();
        this.lastKnown.copy(player.camera.position);
        this.lastKnown.y -= 1.65;
        if (this.state !== "search") this.setState("investigate");
        this.awareness = Math.max(this.awareness, player.sprinting ? 0.5 : 0.18);
        this.decisionTimer = 4;
        this.setPathTo(this.lastKnown);
        this.hearingTimer = player.sprinting ? 1.4 : 2.8;
        if (player.sprinting) this.callbacks.onWarning();
    }

    checkHidingSpots(dt, player) {
        if (!player.hidden || !["search", "investigate", "lost"].includes(this.state)) return;
        const hiddenSpot = HIDING_SPOTS.find((spot) => spot.id === player.hidingSpotId);
        if (!hiddenSpot) return;
        const distanceToSpot = Math.hypot(hiddenSpot.position[0] - this.position.x, hiddenSpot.position[1] - (this.position.y + 1.5), hiddenSpot.position[2] - this.position.z);
        if (this.hidingTarget === hiddenSpot.id && distanceToSpot < 1.8) {
            this.hidingTimer += dt;
            if (this.hidingTimer > 1.25) this.callbacks.onCatch();
            return;
        }
        this.hidingTimer = 0;
        this.hidingCheckTimer -= dt;
        if (this.hidingCheckTimer > 0) return;
        const candidates = HIDING_SPOTS
            .filter((spot) => !this.checkedHidingSpots.has(spot.id))
            .filter((spot) => getFloorForY(spot.position[1]) === getFloorForY(this.position.y + 1.65))
            .map((spot) => ({
                spot,
                distance: Math.hypot(spot.position[0] - this.position.x, spot.position[1] - (this.position.y + 1.5), spot.position[2] - this.position.z)
            }))
            .filter((entry) => entry.distance < 4.5)
            .sort((a, b) => a.distance - b.distance);
        const choice = candidates[0];
        if (!choice) return;
        this.checkedHidingSpots.add(choice.spot.id);
        this.hidingTarget = choice.spot.id;
        this.hidingCheckTimer = 1.1;
        this.lastKnown = new THREE.Vector3(choice.spot.position[0], choice.spot.position[1] - 1.65, choice.spot.position[2]);
        this.setPathTo(this.lastKnown);
        this.callbacks.onWarning();
    }

    placeForEncounter(playerPosition) {
        const playerFloor = getFloorForY(playerPosition.y);
        const candidates = Object.entries(NAV_NODES)
            .filter(([id]) => this.isNodeAccessible(id))
            .map(([id, point]) => ({
                id,
                point,
                distance: Math.hypot(point[0] - playerPosition.x, nodeEyeY(point) - playerPosition.y, point[1] - playerPosition.z)
            }))
            .filter((entry) => getFloorForY(nodeEyeY(entry.point)) === playerFloor)
            .filter((entry) => !this.world.collides(entry.point[0], entry.point[1], 0.32, nodeFootY(entry.point)));
        if (!candidates.length) return false;
        const preferred = candidates.filter((entry) => entry.distance >= 8.5 && entry.distance <= 18);
        const nearby = preferred.length ? preferred : candidates.filter((entry) => entry.distance >= 4.5);
        const choices = nearby.length ? nearby : candidates.filter((entry) => entry.distance >= 2.5);
        const pool = choices.length ? choices : candidates;
        pool.sort((a, b) => Math.abs(a.distance - 12) - Math.abs(b.distance - 12));
        const choice = pool[Math.floor(Math.random() * Math.min(3, pool.length))];
        this.position.set(choice.point[0], nodeFootY(choice.point), choice.point[1]);
        this.yaw = Math.atan2(-(playerPosition.x - this.position.x), -(playerPosition.z - this.position.z));
        this.group.rotation.y = this.yaw;
        this.path = [];
        this.pathIndex = 0;
        this.repathTimer = 0.8;
        return true;
    }

    update(dt, player, flashlightOn) {
        if (!this.enabled || !this.active) return;
        this.time += dt;
        this.creatureSoundTimer -= dt;
        this.repathTimer -= dt;
        this.decisionTimer -= dt;
        this.burstCooldown -= dt;
        const distance = Math.hypot(
            player.camera.position.x - this.position.x,
            player.camera.position.y - (this.position.y + 1.5),
            player.camera.position.z - this.position.z
        );
        const seesPlayer = player.enabled && this.canSeePlayer(player, flashlightOn);

        DOORS.forEach((door) => {
            if (!this.world.doorStates[door.id].unlocked || this.world.doorStates[door.id].open) return;
            const x = door.axis === "x" ? door.center : door.fixed;
            const z = door.axis === "x" ? door.fixed : door.center;
            const y = ROOMS[door.room]?.baseY || 0;
            if (Math.abs(y - this.position.y) < 1.5 && Math.hypot(x - this.position.x, z - this.position.z) < 1.45) {
                this.world.setDoorOpen(door.id, true);
            }
        });

        if (seesPlayer) {
            this.awareness = Math.min(1, this.awareness + dt / this.profile.reactionTime * (flashlightOn ? 1.22 : 1));
            this.lastKnown ||= new THREE.Vector3();
            this.lastKnown.copy(player.camera.position);
            this.lastKnown.y -= 1.65;
            this.lostTimer = 0;
            if (!this.alerted && this.awareness > 0.42) {
                this.alerted = true;
                this.audio.playWarning?.();
                this.callbacks.onWarning();
            }
            if (this.awareness >= 1 && this.state !== "chase" && this.state !== "attack") {
                this.setState("chase");
                this.playMonsterSound("growl", player);
            } else if (this.awareness > 0.42 && !["chase", "attack", "detect"].includes(this.state)) {
                this.setState("detect");
            } else if (this.awareness > 0.08 && !["chase", "attack", "detect"].includes(this.state)) {
                this.setState("suspicious");
            }
        } else {
            this.awareness = Math.max(0, this.awareness - dt * 0.38);
            if (this.awareness < 0.08) this.alerted = false;
            if (this.state === "chase") {
                this.lostTimer += dt;
                if (this.lostTimer > this.profile.loseSightTime) this.setState("lost");
            } else if (["suspicious", "detect"].includes(this.state) && this.awareness <= 0.04) {
                if (this.lastKnown) {
                    this.setState("investigate");
                    this.decisionTimer = 3;
                    this.setPathTo(this.lastKnown);
                } else {
                    this.setState("patrol");
                }
            }
        }

        this.hearMovement(dt, player, distance);
        this.checkHidingSpots(dt, player);

        if (this.burstTell > 0) {
            this.burstTell -= dt;
            if (this.burstTell <= 0) this.burstRemaining = 0.68;
        } else if (this.burstRemaining > 0) {
            this.burstRemaining -= dt;
        }

        let speed = 1.25 * this.profile.enemySpeed;
        if (this.state === "chase") {
            speed = (player.sprinting ? 3.7 : 2.75) * this.profile.enemySpeed;
            if (this.burstTell > 0) speed *= 0.76;
            else if (this.burstRemaining > 0) speed *= 1.18;
            if (this.lastKnown && (this.pathComplete() || this.repathTimer <= 0)) this.setPathTo(this.lastKnown);
            if (seesPlayer && distance > 3.5 && distance < 15 && this.burstCooldown <= 0 && this.burstTell <= 0 && this.burstRemaining <= 0) {
                if (Math.random() < this.profile.burstChance * dt * 0.45) {
                    this.burstTell = 0.44;
                    this.burstCooldown = 6 + Math.random() * 5;
                    this.playMonsterSound("growl", player);
                }
            }
        } else if (this.state === "lost") {
            speed = 1.9 * this.profile.enemySpeed;
            this.lostTimer += dt;
            if (this.lastKnown && (this.pathComplete() || this.repathTimer <= 0)) this.setPathTo(this.lastKnown);
            if (this.lostTimer > 1.2) {
                this.setState("search");
                this.searchTimer = this.profile.searchTime;
            }
        } else if (this.state === "search") {
            speed = 1.65 * this.profile.enemySpeed;
            this.searchTimer -= dt;
            if (this.lastKnown && (this.pathComplete() || this.repathTimer <= 0)) {
                const nearLastKnown = this.position.distanceTo(this.lastKnown) < 1.3;
                const nearby = Object.entries(NAV_NODES)
                    .filter(([id, point]) => this.isNodeAccessible(id)
                        && Math.abs(nodeFootY(point) - this.lastKnown.y) < 1
                        && Math.hypot(point[0] - this.lastKnown.x, point[1] - this.lastKnown.z) > 1.5
                        && Math.hypot(point[0] - this.lastKnown.x, point[1] - this.lastKnown.z) < 6)
                    .map(([, point]) => point);
                const point = nearLastKnown && nearby.length
                    ? nearby[Math.floor(Math.random() * nearby.length)]
                    : null;
                const target = point
                    ? new THREE.Vector3(point[0], nodeFootY(point), point[1])
                    : this.lastKnown;
                this.setPathTo(target);
            }
            if (this.searchTimer <= 0) this.setState("return");
        } else if (this.state === "investigate") {
            speed = 1.8 * this.profile.enemySpeed;
            if (this.lastKnown && (this.pathComplete() || this.repathTimer <= 0)) this.setPathTo(this.lastKnown);
            if (this.pathComplete() && this.decisionTimer <= 0) {
                this.setState("search");
                this.searchTimer = this.profile.searchTime * 0.7;
            }
        } else if (this.state === "return") {
            speed = 1.4 * this.profile.enemySpeed;
            this.returnTimer -= dt;
            if (this.pathComplete() || this.returnTimer <= 0) {
                this.setState("patrol");
                this.choosePatrolTarget();
            }
        } else if (["suspicious", "detect", "attack"].includes(this.state)) {
            speed = 0;
        } else if (this.state === "idle") {
            speed = 0;
            if (this.decisionTimer <= 0) {
                this.setState("patrol");
                this.choosePatrolTarget();
            }
        } else {
            speed = 1.05 * this.profile.patrolSpeed;
            if (this.pathComplete()) this.choosePatrolTarget();
        }

        this.moving = false;
        if (this.state === "chase" && seesPlayer) {
            const dx = player.camera.position.x - this.position.x;
            const dz = player.camera.position.z - this.position.z;
            const dy = player.camera.position.y - 1.65 - this.position.y;
            const directDistance = Math.hypot(dx, dz);
            if (Math.abs(dy) < 2.2) this.position.y += Math.max(-speed * dt, Math.min(speed * dt, dy));
            if (directDistance > 0.01) {
                const strafe = Math.sin(this.time * 2.9) * this.profile.unpredictability * 0.12;
                const directionX = dx / directDistance - dz / directDistance * strafe;
                const directionZ = dz / directDistance + dx / directDistance * strafe;
                const directionLength = Math.hypot(directionX, directionZ) || 1;
                const collided = this.world.resolveMovement(
                    this.position,
                    directionX / directionLength * speed * dt,
                    directionZ / directionLength * speed * dt,
                    0.32
                );
                this.yaw = Math.atan2(-directionX, -directionZ);
                this.group.rotation.y = this.yaw;
                this.moving = !collided;
                if (collided && this.repathTimer <= 0) this.setPathTo(this.lastKnown);
            }
        } else if (!["idle", "suspicious", "detect", "attack"].includes(this.state)) {
            this.moving = this.followPath(dt, speed);
        }

        if (["suspicious", "detect"].includes(this.state)) {
            const target = seesPlayer ? player.camera.position : this.lastKnown;
            if (target) {
                const desiredYaw = Math.atan2(-(target.x - this.position.x), -(target.z - this.position.z));
                const difference = Math.atan2(Math.sin(desiredYaw - this.yaw), Math.cos(desiredYaw - this.yaw));
                this.yaw += difference * Math.min(1, dt * 5);
                this.group.rotation.y = this.yaw;
            }
        }
        if (!this.moving && this.state === "patrol" && this.decisionTimer <= 0) {
            this.decisionTimer = 1.2 + Math.random() * 2;
            this.choosePatrolTarget();
        }

        if (this.creatureSoundTimer <= 0 && distance < 20) {
            const variant = this.state === "chase"
                ? (Math.random() > 0.78 ? "roar" : "growl")
                : (Math.random() > 0.55 ? "breath" : "growl");
            this.playMonsterSound(variant, player);
            this.creatureSoundTimer = this.state === "chase" ? 2.5 + Math.random() * 1.8 : 5.5 + Math.random() * 4;
        }

        this.model.update(dt, {
            enemyState: this.state,
            moving: this.moving,
            speed,
            awareness: this.awareness,
            playerPosition: this.awareness > 0.04 || ["chase", "search", "detect", "suspicious"].includes(this.state) ? player.camera.position : null,
            yaw: this.yaw,
            time: this.time
        });

        if (distance < 0.85 && player.enabled && !player.hidden) {
            this.setState("attack");
            this.model.triggerGesture("attack");
            this.callbacks.onCatch();
        }
    }

    investigate(position) {
        this.lastKnown = new THREE.Vector3(position.x, soundFootY(position, this.position.y), position.z);
        this.setState("investigate");
        this.setPathTo(this.lastKnown);
        this.decisionTimer = 5;
    }

    snapshot() {
        return {
            position: [this.position.x, this.position.y, this.position.z],
            yaw: this.yaw,
            state: this.state,
            lastKnown: this.lastKnown ? [this.lastKnown.x, this.lastKnown.y, this.lastKnown.z] : null,
            patrolIndex: this.patrolIndex,
            awareness: this.awareness,
            active: this.active
        };
    }

    dispose() {
        this.model?.dispose();
        this.scene.remove(this.group);
    }
}

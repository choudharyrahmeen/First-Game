import * as THREE from "../vendor/three.module.js";
import { AssetLoader } from "./asset-loader.js";
import { AudioManager } from "./audio-manager.js";
import { Enemy } from "./enemy.js";
import { Flashlight } from "./flashlight.js";
import { HorrorDirector } from "./horror-director.js";
import { JumpScareManager } from "./jumpscare-manager.js";
import { PlayerController } from "./player.js";
import { getDayCheckpoint, getDayEncounterTime, getObjective } from "./progression.js";
import { DOORS, HIDING_SPOTS, ROOM_IDS, ROOMS, STAIRS, getRoomAt } from "./room-data.js";
import { World } from "./world.js";
import { SAVE_VERSION, createCatchRestart } from "./save-manager.js";
import { Storm } from "./storm.js";
import { ScriptedAppearanceManager } from "./scripted-appearances.js";
import { ScareDirector } from "./scare-director.js";

export class GameEngine {
    constructor(options) {
        this.options = options;
        this.ui = options.ui;
        this.saveManager = options.saveManager;
        this.settings = options.settings;
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.shadowsEnabled = null;
        this.canvas = null;
        this.world = null;
        this.player = null;
        this.enemy = null;
        this.flashlight = null;
        this.audio = null;
        this.assetLoader = null;
        this.initialized = false;
        this.disposed = false;
        this.paused = true;
        this.ended = false;
        this.awaitingEntry = false;
        this.pointerLocked = false;
        this.animationFrame = 0;
        this.lastFrameTime = 0;
        this.elapsed = 0;
        this.dayElapsed = 0;
        this.day = 1;
        this.lives = 3;
        this.deathPending = false;
        this.dayCheckpoint = null;
        this.transitioning = false;
        this.pendingRestart = null;
        this.autosaveTimer = 0;
        this.horrorDirector = null;
        this.horrorState = null;
        this.jumpScares = null;
        this.scareDirector = null;
        this.appearances = null;
        this.storm = null;
        this.hemisphereLight = null;
        this.ambientLight = null;
        this.moonlight = null;
        this.hudTimer = 0;
        this.interactionTimer = 0;
        this.frameTimeAvg = 1 / 60;
        this.qualityScale = 1;
        this.qualityTimer = 0;
        this.basePixelRatio = 1;
        this.shadowFrame = 0;
        this.qualityCooldown = 0;
        this.loopErrorCount = 0;
        this.perfStats = { fps: 60, scale: 1 };
        this.touchMode = false;
        this.hasStarted = false;
        this.currentRoom = null;
        this.checkpoint = null;
        this.objectiveId = "find-brass-key";
        this.initialLoading = true;
        this.loadingTextureProgress = 0;
        this.abort = new AbortController();
        this.tempForward = new THREE.Vector3();
    }

    async initialize(save) {
        this.touchMode = Boolean(
            globalThis.matchMedia?.("(pointer: coarse)")?.matches
            || globalThis.navigator?.maxTouchPoints > 0
        );
        this.settings = {
            ...this.settings,
            difficulty: save.difficulty || this.settings.difficulty,
            touch: this.touchMode
        };
        this.day = save.day || 1;
        this.lives = Number.isInteger(save.lives) ? Math.max(0, Math.min(3, save.lives)) : 3;
        this.dayElapsed = save.dayElapsed || 0;
        const initialDayCheckpoint = save.dayCheckpoint || getDayCheckpoint(this.day);
        this.dayCheckpoint = {
            position: [...initialDayCheckpoint.position],
            yaw: initialDayCheckpoint.yaw,
            room: initialDayCheckpoint.room
        };
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x020307);
        this.scene.fog = new THREE.FogExp2(0x05070a, 0.042);
        this.storm = new Storm();
        this.clearSkyColor = new THREE.Color(0x020307);
        this.lightningSkyColor = new THREE.Color(0x7189a8);
        this.camera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.08, 80);
        this.scene.add(this.camera);

        this.renderer = new THREE.WebGLRenderer({
            antialias: this.settings.graphics === "high",
            powerPreference: "high-performance"
        });
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 0.98;
        this.renderer.shadowMap.enabled = this.settings.graphics !== "low";
        this.renderer.shadowMap.type = this.settings.graphics === "high" ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
        this.renderer.shadowMap.autoUpdate = false;
        this.renderer.shadowMap.needsUpdate = true;
        this.shadowFrame = 0;
        this.shadowsEnabled = this.renderer.shadowMap.enabled;
        this.canvas = this.renderer.domElement;
        this.canvas.className = "game-canvas";
        this.canvas.id = "game-canvas";
        this.canvas.tabIndex = 0;
        document.body.appendChild(this.canvas);
        this.applySettings(this.settings);

        const hemisphere = new THREE.HemisphereLight(0x8391a4, 0x17110d, 0.68);
        this.hemisphereLight = hemisphere;
        this.scene.add(hemisphere);
        const ambient = new THREE.AmbientLight(0x5b6170, 0.3);
        this.ambientLight = ambient;
        this.scene.add(ambient);
        const moonlight = new THREE.DirectionalLight(0x9fb6d4, 0.85);
        this.moonlight = moonlight;
        moonlight.position.set(-12, 20, 8);
        this.scene.add(moonlight);

        this.audio = new AudioManager(this.settings);
        this.assetLoader = new AssetLoader({
            quality: this.settings.graphics,
            warmTexture: (texture) => this.renderer?.initTexture(texture),
            onProgress: (loaded, total) => {
                if (!this.initialLoading || !total) return;
                const progress = 30 + (loaded / total) * 43;
                this.loadingTextureProgress = Math.max(this.loadingTextureProgress, progress);
                this.options.onProgress?.(this.loadingTextureProgress, "Creating worn surfaces...");
            }
        });
        this.assetLoader.prewarmGate = () => this.paused || this.awaitingEntry;

        this.world = new World(this.scene, this.assetLoader, {
            onPickup: (pickup) => this.handlePickup(pickup),
            onDoorChange: (id, open) => this.handleDoorChange(id, open),
            onStorageChange: (container, open) => {
                const position = {
                    x: container.position[0],
                    y: container.position[1] + (ROOMS[container.room]?.baseY || 0),
                    z: container.position[2]
                };
                this.audio.playStorage(open, container.sound, position);
                this.enemy.reactToSound(position, open ? 0.34 : 0.22, "storage");
            },
            onRoomChange: (roomId) => this.handleRoomChange(roomId),
            onPuzzleSolved: () => {
                this.audio.playCreak(this.player.camera.position, 0.65);
                this.updateObjective();
            },
            onHidingChange: (hidden, spot) => {
                if (hidden) this.audio.playCreak(this.camera.position, 0.3);
            },
            onDrop: (item) => {
                const dropPosition = { x: item.position[0], y: item.position[1], z: item.position[2] };
                this.audio.playDrop(dropPosition);
                this.enemy.reactToSound(dropPosition, 1, "drop");
                this.updateHUD();
                this.saveNow();
            },
            onAreaLoading: (name) => this.ui.showAreaLoading(`LOADING ${name.toUpperCase()}...`),
            onError: (error) => {
                console.error("Area loading failed:", error);
                this.ui.notify("An area could not be loaded. Try moving closer again.", 4200);
            }
        });
        this.world.restore(save);
        this.world.currentDay = this.day;

        this.player = new PlayerController(this.camera, this.world, this.settings, {
            onFootstep: (sprint, crouch) => this.audio.playFootstep(sprint, crouch, this.camera.position),
            onBreath: (intensity) => this.audio.playBreath(intensity, this.camera.position),
            onExhausted: () => {
                this.audio.playWarning();
                this.ui.notify("Out of breath. Stop sprinting to recover.", 2800);
            }
        });
        this.player.restore(save);
        this.ui.attachTouchControls(this.player, {
            light: () => { if (!this.player.hidden) this.flashlight?.toggle(); },
            interact: () => this.interact(),
            pause: () => this.pause()
        });

        this.flashlight = new Flashlight(this.camera, this.settings, {
            onToggle: (on) => {
                if (this.renderer) this.renderer.shadowMap.needsUpdate = true;
                this.audio.playFlashlight(on);
                this.updateHUD();
            },
            onEmpty: () => {
                this.ui.notify("The flashlight battery is empty.", 3600);
                this.jumpScares?.trigger("flashlight", { intensity: 0.8 });
            }
        });
        this.flashlight.restore(save);

        this.enemy = new Enemy(this.scene, this.world, this.audio, {
            onCatch: () => this.gameOver(),
            onStateChange: (state) => {
                if (state === "chase") this.ui.notify("It has found you.", 1900);
            },
            onWarning: () => this.ui.notify("Something has noticed you.", 1800),
            onMonsterSound: (variant) => {
                if (variant === "roar") this.world.triggerFlicker(this.currentRoom || "hall", 1.8);
            }
        }, {
            difficulty: this.settings.difficulty,
            graphics: this.settings.graphics
        });
        this.enemy.restore(save.enemy);
        this.jumpScares = new JumpScareManager(this.scene, this.camera, {
            onTriggered: (event) => this.scareDirector?.record(event),
            onScare: (event) => {
                this.ui.flashJumpscare();
                this.audio.playStinger(false);
                this.audio.playDistantScream(event.position, 0.65 * event.intensity);
                this.flashlight.setThreat(1);
                this.world.triggerFlicker(this.currentRoom || "hall", 1.4);
                this.enemy.reactToSound(event.position, 0.75 * event.intensity, "knock");
            }
        });
        this.scareDirector = new ScareDirector(this.jumpScares, {
            state: save.scareDirector,
            elapsed: save.elapsed,
            getPosition: () => this.getHorrorSoundPosition()
        });
        this.appearances = new ScriptedAppearanceManager(this.jumpScares, {
            triggered: save.scriptedAppearances || [],
            getPosition: (appearance) => this.getAppearancePosition(appearance),
            onAppearance: (event, position) => this.handleScriptedAppearance(event, position)
        });
        this.horrorDirector = new HorrorDirector({
            difficulty: this.settings.difficulty,
            encounterAt: getDayEncounterTime(this.day)
        });
        this.horrorDirector.setElapsed(this.dayElapsed);
        this.horrorState = {
            stage: this.horrorDirector.stage,
            threat: this.horrorDirector.threat,
            remaining: this.horrorDirector.remaining
        };
        if (this.horrorDirector.appeared && !this.enemy.active) this.spawnEncounter();
        this.checkpoint = {
            position: [...save.checkpoint.position],
            yaw: save.checkpoint.yaw,
            room: save.checkpoint.room
        };
        this.elapsed = save.elapsed;
        this.currentRoom = save.player.room;
        this.audio.setRoom(save.player.room);
        this.ui.setDifficulty(this.settings.difficulty);
        this.ui.setDay(this.day);
        this.ui.setLives(this.lives);
        this.ui.setHiding(HIDING_SPOTS.find((spot) => spot.id === this.world.hiding?.spotId) || null);

        this.options.onProgress?.(78, "Opening the foyer...");
        await this.world.ensureRoom(save.player.room);
        if (this.disposed) return;
        this.options.onProgress?.(94, "Listening to the house...");
        this.setupEvents();
        this.updateObjective();
        this.updateHUD();
        this.initialized = true;
        this.initialLoading = false;
        setTimeout(() => {
            if (!this.disposed) this.assetLoader?.prewarm();
        }, 300);
        this.options.onProgress?.(100, "Ready.");
        this.awaitingEntry = true;
        this.paused = true;
        this.ui.showHUD();
        this.ui.showClickToPlay(() => this.enterGame(), this.touchMode);
    }

    setupEvents() {
        const signal = this.abort.signal;
        document.addEventListener("pointerlockchange", () => {
            const locked = document.pointerLockElement === this.canvas;
            const wasLocked = this.pointerLocked;
            this.pointerLocked = locked;
            this.player.setPointerLocked(locked);
            if (locked) {
                this.ui.hideClickToPlay();
                this.beginPlay();
            } else if (wasLocked && !this.paused && !this.ended) {
                this.pause();
            }
        }, { signal });

        document.addEventListener("pointerlockerror", () => {
            if (this.disposed || this.ended) return;
            this.ui.notify("Mouse capture was blocked. Click ENTER THE DARK to try again.", 4200);
            this.pause(false);
            this.awaitingEntry = true;
            this.ui.showClickToPlay(() => this.enterGame(), this.touchMode);
        }, { signal });

        document.addEventListener("keydown", (event) => {
            if (!this.initialized || this.paused || this.ended) return;
            if (event.code === "KeyF" && !event.repeat) {
                event.preventDefault();
                if (!this.player.hidden) this.flashlight.toggle();
            } else if (event.code === "KeyE" && !event.repeat) {
                event.preventDefault();
                this.interact();
            } else if (event.code === "KeyQ" && !event.repeat) {
                event.preventDefault();
                this.dropBattery();
            } else if (event.code === "KeyP" && !event.repeat) {
                event.preventDefault();
                this.pause();
            } else if (event.code === "Escape" && !this.pointerLocked) {
                this.pause();
            }
        }, { signal });

        this.canvas.addEventListener("click", () => {
            if (!this.touchMode && !this.paused && !this.pointerLocked && !this.ended) this.requestResume();
        }, { signal });
        this.canvas.addEventListener("contextmenu", (event) => event.preventDefault(), { signal });
        window.addEventListener("resize", () => this.resize(), { signal });
        document.addEventListener("visibilitychange", () => {
            if (document.hidden && !this.paused && !this.ended) this.pause();
        }, { signal });
        this.canvas.addEventListener("webglcontextlost", (event) => {
            event.preventDefault();
            this.pause(false);
            this.ui.showError("The graphics context was lost. Reload the page to return to your saved checkpoint.", {
                retry: () => window.location.reload(),
                menu: () => this.returnToMenu()
            });
        }, { signal });
    }

    async enterGame() {
        if (this.disposed || this.ended) return;
        this.awaitingEntry = false;
        this.ui.hideClickToPlay();
        const audioReady = this.audio.unlock();
        if (this.touchMode) {
            await audioReady.catch(() => false);
            this.beginPlay();
            return;
        }
        try {
            const request = this.canvas.requestPointerLock();
            if (request && typeof request.then === "function") await request;
        } catch {
            await audioReady.catch(() => false);
            this.pause(false);
            this.awaitingEntry = true;
            this.ui.showClickToPlay(() => this.enterGame(), this.touchMode);
            return;
        }
        await audioReady.catch(() => false);
        if (document.pointerLockElement !== this.canvas) {
            this.pause(false);
            this.awaitingEntry = true;
            this.ui.showClickToPlay(() => this.enterGame(), this.touchMode);
        }
    }

    async requestResume() {
        if (this.disposed || this.ended) return;
        this.ui.hidePause();
        this.ui.hideClickToPlay();
        const audioReady = this.audio.unlock()
            .then((ready) => { if (ready) this.audio.setPaused(false); })
            .catch(() => false);
        if (this.touchMode) {
            await audioReady;
            this.beginPlay();
            return;
        }
        try {
            const request = this.canvas.requestPointerLock();
            if (request && typeof request.then === "function") await request;
        } catch {
            await audioReady;
            this.audio.setPaused(true);
            this.ui.setPauseTime(this.elapsed);
            this.ui.showPause({
                resume: () => this.requestResume(),
                settings: () => this.openSettings(),
                menu: () => this.returnToMenu(),
                exit: () => window.exitGame()
            });
            this.ui.notify("Click inside the game to capture the mouse.", 3200);
            return;
        }
        await audioReady;
        if (document.pointerLockElement !== this.canvas) {
            this.audio.setPaused(true);
            this.ui.setPauseTime(this.elapsed);
            this.ui.showPause({
                resume: () => this.requestResume(),
                settings: () => this.openSettings(),
                menu: () => this.returnToMenu(),
                exit: () => window.exitGame()
            });
        }
    }

    beginPlay() {
        if (this.disposed || this.ended) return;
        this.paused = false;
        this.awaitingEntry = false;
        this.transitioning = false;
        this.player.setEnabled(true);
        this.enemy.setEnabled(true);
        this.audio.setPaused(false);
        if (!this.hasStarted) {
            this.hasStarted = true;
            this.audio.playGameStart();
        }
        this.ui.hidePause();
        this.ui.hideClickToPlay();
        this.lastFrameTime = performance.now();
        this.startLoop();
    }

    pause(showMenu = true) {
        if (this.disposed) return;
        if (this.paused) {
            this.audio?.setPaused(true);
            return;
        }
        this.paused = true;
        this.stopLoop();
        this.player?.setEnabled(false);
        this.enemy?.setEnabled(false);
        this.audio?.setPaused(true);
        const saved = this.saveNow();
        this.ui.setHint("");
        this.ui.setPauseTime(this.elapsed, Boolean(saved));
        if (!saved) this.ui.notify(this.saveManager.lastError || "The game could not be saved.", 4200);
        if (document.pointerLockElement === this.canvas) document.exitPointerLock();
        if (showMenu && this.initialized) {
            this.ui.showPause({
                resume: () => this.requestResume(),
                settings: () => this.openSettings(),
                menu: () => this.returnToMenu(),
                exit: () => window.exitGame()
            });
        }
    }

    openSettings() {
        this.pause(false);
        const returnToPause = () => {
            this.ui.setPauseTime(this.elapsed, true);
            this.ui.showPause({
                resume: () => this.requestResume(),
                settings: () => this.openSettings(),
                menu: () => this.returnToMenu(),
                exit: () => window.exitGame()
            });
        };
        this.ui.openSettings(this.settings, (nextSettings) => {
            this.applySettings(nextSettings);
            this.options.onSettingsChange?.(nextSettings);
            this.saveNow();
            returnToPause();
        }, returnToPause);
    }

    applySettings(settings) {
        const graphicsChanged = this.settings?.graphics !== settings.graphics;
        this.settings = { ...settings, touch: this.touchMode };
        const shadowsEnabled = settings.graphics !== "low";
        const shadowModeChanged = Boolean(this.renderer) && this.shadowsEnabled !== shadowsEnabled;
        if (graphicsChanged) {
            this.qualityScale = 1;
            this.qualityCooldown = 0;
        }
        if (this.renderer) {
            const ratio = settings.graphics === "low"
                ? 0.9
                : settings.graphics === "high"
                    ? Math.min(window.devicePixelRatio || 1, 1.5)
                    : Math.min(window.devicePixelRatio || 1, 1);
            this.basePixelRatio = ratio;
            this.renderer.setPixelRatio(ratio * (this.qualityScale ?? 1));
            this.renderer.setSize(window.innerWidth, window.innerHeight, false);
            this.renderer.shadowMap.enabled = shadowsEnabled;
            this.renderer.shadowMap.type = settings.graphics === "high" ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
            this.renderer.shadowMap.needsUpdate = true;
        }
        this.shadowsEnabled = shadowsEnabled;
        this.player?.applySettings(settings);
        this.flashlight?.applySettings(settings);
        this.audio?.applySettings(settings);
        this.enemy?.setDifficulty(this.settings.difficulty);
        this.horrorDirector?.setDifficulty(this.settings.difficulty);
        this.ui.setDifficulty(this.settings.difficulty);
        if (shadowModeChanged && this.scene) {
            this.scene.traverse((object) => {
                if (object.material) {
                    const materials = Array.isArray(object.material) ? object.material : [object.material];
                    materials.forEach((material) => { material.needsUpdate = true; });
                }
            });
        }
    }

    resize() {
        if (!this.renderer || !this.camera) return;
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    }

    startLoop() {
        if (this.animationFrame || this.paused || this.disposed) return;
        this.lastFrameTime = performance.now();
        this.animationFrame = requestAnimationFrame((time) => this.tick(time));
    }

    stopLoop() {
        if (this.animationFrame) cancelAnimationFrame(this.animationFrame);
        this.animationFrame = 0;
    }

    tick(time) {
        this.animationFrame = 0;
        if (this.paused || this.ended || this.disposed) return;
        try {
            this.stepFrame(time);
            this.loopErrorCount = 0;
        } catch (error) {
            this.loopErrorCount = (this.loopErrorCount || 0) + 1;
            if (this.loopErrorCount <= 3) console.error("Frame update failed:", error);
            if (this.loopErrorCount > 30) {
                this.pause(false);
                this.ui?.showError?.("The game hit an unexpected problem. Reload the page to return to your saved checkpoint.", {
                    retry: () => window.location.reload(),
                    menu: () => this.returnToMenu()
                });
                return;
            }
        }
        if (!this.paused && !this.ended && !this.disposed) {
            this.animationFrame = requestAnimationFrame((nextTime) => this.tick(nextTime));
        }
    }

    stepFrame(time) {
        if (this.paused || this.ended || this.disposed) return;
        const rawDt = Math.max(0, (time - this.lastFrameTime) / 1000);
        const dt = Math.min(0.05, rawDt);
        this.lastFrameTime = time;
        this.elapsed += dt;
        this.dayElapsed += dt;
        this.autosaveTimer += dt;

        const outdoor = ROOMS[this.currentRoom]?.outdoor === true;
        const weatherEvents = this.storm.update(dt, { indoor: !outdoor });
        weatherEvents.forEach((event) => this.handleWeatherEvent(event));
        this.updateStormLighting(outdoor);
        this.audio.updateListener(this.camera);
        this.audio.update(dt, outdoor, this.storm.state);
        this.player.update(dt);
        this.flashlight.update(dt, {
            moving: this.player.moving,
            sprinting: this.player.sprinting,
            lightning: this.storm.state.lightning
        });
        this.world.update(dt, this.player.camera.position, this.storm.state);
        this.jumpScares.update(dt);
        this.appearances.update(dt, {
            day: this.day,
            elapsed: this.dayElapsed
        });
        this.appearances.tickDuration(dt);
        this.scareDirector.update(dt);
        this.updateHorrorDirector(dt);
        if (this.horrorDirector?.appeared && !this.enemy.active) this.spawnEncounter();
        this.enemy.update(dt, this.player, this.flashlight.on);
        if (this.ended) return;
        this.enemy.group.visible = this.enemy.active && (
            this.world.loadedRooms.has(getRoomAt(this.enemy.position.x, this.enemy.position.z, this.enemy.position.y + 1.65))
            || this.enemy.position.distanceTo(this.player.camera.position) < 11
        );
        this.interactionTimer = (this.interactionTimer ?? 0) + dt;
        if (this.interactionTimer >= 0.08) {
            this.interactionTimer = 0;
            this.updateInteractionHint();
        }
        this.hudTimer += dt;
        if (this.hudTimer >= 0.1) {
            this.hudTimer = 0;
            this.updateHUD();
        }
        this.updateAdaptiveQuality(rawDt);

        const exitDoor = this.world.doorStates.exitDoor;
        if (
            this.day === 4
            && this.world.inventory.keys.length === 5
            && this.world.inventory.books.length === 5
            && this.world.inventory.keys.includes("rustedKey")
            && this.world.puzzles.archiveCabinet
            && this.world.puzzles.libraryOrder
            && this.world.puzzles.observatorySymbols
            && exitDoor.unlocked && exitDoor.open
            && this.player.camera.position.z > 10.35
        ) {
            this.victory();
            return;
        }
        if (this.autosaveTimer >= 15) {
            this.autosaveTimer = 0;
            this.saveNow();
        }
        if (this.renderer.shadowMap?.enabled && this.flashlight?.on) {
            const interval = (this.qualityScale ?? 1) < 0.85 ? 3 : 2;
            this.shadowFrame = ((this.shadowFrame ?? 0) + 1) % interval;
            if (this.shadowFrame === 0) this.renderer.shadowMap.needsUpdate = true;
        }
        if (!this.paused && !this.ended) this.renderer.render(this.scene, this.camera);
    }

    updateAdaptiveQuality(rawDt) {
        if (!(rawDt > 0) || rawDt > 0.25) return;
        this.frameTimeAvg = (this.frameTimeAvg ?? rawDt) * 0.9 + rawDt * 0.1;
        this.qualityTimer = (this.qualityTimer ?? 0) + rawDt;
        if (this.qualityTimer < 3) return;
        this.qualityTimer = 0;
        this.qualityScale ??= 1;
        this.perfStats = { fps: Math.round(1 / this.frameTimeAvg), scale: this.qualityScale };
        if ((this.elapsed ?? 0) < 2 || !this.renderer?.setPixelRatio) return;
        if (!this.basePixelRatio || this.settings?.graphics === "low") return;
        const sinceChange = (this.elapsed ?? 0) - (this.lastQualityChange ?? -100);
        if (this.frameTimeAvg > 1 / 48 && this.qualityScale > 0.6 && sinceChange > 2.5) {
            this.qualityScale = Math.max(0.6, this.qualityScale - 0.1);
            this.applyQualityScale();
        } else if (this.frameTimeAvg < 1 / 58 && this.qualityScale < 1 && sinceChange > 6) {
            this.qualityScale = Math.min(1, this.qualityScale + 0.05);
            this.applyQualityScale();
        }
        this.perfStats.scale = this.qualityScale;
    }

    applyQualityScale() {
        this.renderer.setPixelRatio(this.basePixelRatio * this.qualityScale);
        if (this.renderer.shadowMap) this.renderer.shadowMap.needsUpdate = true;
        this.lastQualityChange = this.elapsed;
    }

    updateStormLighting(outdoor) {
        const lightning = this.storm.state.lightning;
        const wind = this.storm.state.wind;
        this.moonlight.intensity = 0.85 + lightning * 5.5;
        this.hemisphereLight.intensity = 0.68 + lightning * 0.85;
        this.ambientLight.intensity = 0.3 + lightning * 0.48;
        this.renderer.toneMappingExposure = 0.98 + lightning * 0.18;
        this.scene.background.lerpColors(this.clearSkyColor, this.lightningSkyColor, lightning * 0.72);
        this.scene.fog.color.setRGB(
            0.02 + lightning * 0.22,
            0.028 + lightning * 0.25,
            0.04 + lightning * 0.3
        );
        this.scene.fog.density = (outdoor ? 0.046 : 0.038) + wind * 0.004;
    }

    handleWeatherEvent(event) {
        if (event.type === "lightning") {
            this.audio.playLightning(null, event.intensity);
            if (!ROOMS[this.currentRoom]?.outdoor) {
                this.jumpScares.maybeTrigger("window", {
                    position: this.getHorrorSoundPosition(),
                    intensity: event.intensity
                }, 0.3);
            }
        } else if (event.type === "thunder") {
            this.audio.playThunder(event.intensity);
            this.jumpScares.maybeTrigger("environmental", { intensity: event.intensity }, 0.12);
        } else if (event.type === "drip" || event.type === "rattle") {
            const position = this.getHorrorSoundPosition();
            if (event.type === "drip") this.audio.playDrip(position, event.intensity);
            else {
                this.audio.playRattle(position, event.intensity);
                this.enemy.reactToSound(position, event.intensity * 0.35, "knock");
            }
        }
    }

    updateHorrorDirector(dt) {
        const state = this.horrorDirector.update(dt, {
            moving: this.player.moving,
            sprinting: this.player.sprinting
        });
        this.horrorState = state;
        this.audio.setThreat(state.threat);
        this.flashlight.setThreat(state.threat);
        this.world.setThreat(state.threat);
        state.events.forEach((event) => this.handleHorrorEvent(event));
    }

    handleHorrorEvent(event) {
        const position = this.getHorrorSoundPosition();
        const intensity = Math.max(0.35, event.intensity);
        if (event.type === "stage") {
            const messages = {
                distant: "A sound moves somewhere beyond the walls.",
                unease: "The house seems to be listening.",
                presence: "You feel watched. Keep your light ready.",
                imminent: "Footsteps stop outside. Something is coming."
            };
            this.ui.notify(messages[event.stage] || "The darkness shifts.", 3600);
        } else if (event.type === "encounter") {
            this.spawnEncounter();
        } else if (event.type === "creak") {
            this.audio.playCreak(position, intensity);
            this.jumpScares.maybeTrigger("room", { position, intensity }, 0.08);
        } else if (event.type === "whisper") {
            this.audio.playWhisper(position, intensity);
        } else if (event.type === "distantKnock") {
            this.audio.playKnock(position, intensity);
            this.world.triggerFlicker(this.currentRoom || "hall", 1.6);
            this.jumpScares.maybeTrigger("sound", { position, intensity }, 0.32);
        } else if (event.type === "breath") {
            this.audio.playBreath(0.6 * intensity, position);
        } else if (event.type === "distantFootsteps") {
            this.audio.playDistantFootsteps(position, intensity);
            this.jumpScares.maybeTrigger("corridor", { position, intensity }, 0.3);
        } else if (event.type === "growl") {
            this.audio.playCreature(11, "growl", position);
        } else if (event.type === "distantScream") {
            this.audio.playDistantScream(position, intensity);
        } else if (event.type === "heartbeat") {
            this.audio.playHeartbeat(intensity);
        } else if (event.type === "lightSurge") {
            this.world.triggerFlicker(this.currentRoom || "hall", 2.4 + intensity * 2);
            this.audio.playCreak(position, intensity * 0.7);
            const category = ["bedroom", "upperSuite", "upperBathroom", "thirdBathroom", "atticBedroom"].includes(this.currentRoom)
                ? "mirror"
                : "room";
            this.jumpScares.maybeTrigger(category, { position, intensity }, 0.22);
        }
    }

    getAppearancePosition(appearance) {
        const foot = this.camera.position.clone();
        foot.y -= 1.65;
        if (appearance.category === "behind") return foot;
        if (appearance.category === "window") {
            const position = this.getHorrorSoundPosition();
            position.y = foot.y;
            return position;
        }
        if (appearance.category === "staircase") {
            const floor = ROOMS[this.currentRoom]?.floor || 0;
            const stair = STAIRS.filter((entry) => ROOMS[entry.room].floor === floor)
                .sort((a, b) => Math.hypot(a.position[0] - foot.x, a.position[2] - foot.z)
                    - Math.hypot(b.position[0] - foot.x, b.position[2] - foot.z))[0];
            if (stair) return new THREE.Vector3(stair.position[0], ROOMS[stair.room].baseY, stair.position[2]);
        }
        if (appearance.category === "door") {
            const floor = ROOMS[this.currentRoom]?.floor || 0;
            const door = DOORS.filter((entry) => ROOMS[entry.room].floor === floor)
                .sort((a, b) => {
                    const aX = a.axis === "x" ? a.center : a.fixed;
                    const aZ = a.axis === "x" ? a.fixed : a.center;
                    const bX = b.axis === "x" ? b.center : b.fixed;
                    const bZ = b.axis === "x" ? b.fixed : b.center;
                    return Math.hypot(aX - foot.x, aZ - foot.z) - Math.hypot(bX - foot.x, bZ - foot.z);
                })[0];
            if (door) {
                return new THREE.Vector3(
                    door.axis === "x" ? door.center : door.fixed,
                    ROOMS[door.room].baseY,
                    door.axis === "x" ? door.fixed : door.center
                );
            }
        }
        return foot;
    }

    handleScriptedAppearance(appearance, position) {
        this.ui.notify(appearance.title, 4600);
        this.world.triggerFlicker(this.currentRoom || "hall", 3 + appearance.intensity * 2);
        this.enemy.reactToSound(position, appearance.intensity, "knock");
        if (appearance.sound === "window") {
            this.audio.playRattle(position, appearance.intensity);
            this.audio.playDistantScream(position, appearance.intensity);
        } else if (appearance.sound === "stairs") {
            this.audio.playDistantFootsteps(position, appearance.intensity);
            this.audio.playCreak(position, appearance.intensity);
        } else if (appearance.sound === "breath") {
            this.audio.playBreath(0.95, position);
            this.audio.playCreature(3, "growl", position);
        } else {
            this.audio.playKnock(position, appearance.intensity);
            this.audio.playDoor(false, position);
            this.audio.playCreature(3, "roar", position);
        }
        if (["window", "door"].includes(appearance.sound)) {
            const lightning = this.storm.strike();
            if (lightning) this.audio.playLightning(null, lightning.intensity);
        }
        this.saveNow();
    }

    getHorrorSoundPosition() {
        this.player.getForward(this.tempForward);
        const distance = 5 + Math.random() * 7;
        const side = (Math.random() - 0.5) * 8;
        return new THREE.Vector3(
            this.player.camera.position.x + this.tempForward.x * distance + this.tempForward.z * side,
            this.player.camera.position.y - 0.75 + (Math.random() - 0.5) * 0.6,
            this.player.camera.position.z + this.tempForward.z * distance - this.tempForward.x * side
        );
    }

    spawnEncounter() {
        if (this.enemy.active) return false;
        const spawned = this.enemy.placeForEncounter(this.player.camera.position);
        if (!spawned) {
            const room = ROOMS[this.currentRoom];
            const checkpoint = room?.checkpoint;
            if (!checkpoint || this.world.collides(checkpoint[0], checkpoint[2], 0.32, checkpoint[1] - 1.65)) return false;
            this.enemy.position.set(checkpoint[0], checkpoint[1] - 1.65, checkpoint[2]);
        }
        this.enemy.awareness = 0;
        this.enemy.alerted = false;
        this.enemy.lastKnown = null;
        this.enemy.setState("patrol");
        this.enemy.activate();
        const roomId = getRoomAt(this.enemy.position.x, this.enemy.position.z, this.enemy.position.y + 1.65);
        if (roomId) this.world.ensureRoom(roomId).catch(() => {});
        const distance = this.enemy.position.distanceTo(this.player.camera.position);
        this.audio.playCreature(distance, "roar", this.enemy.position);
        this.world.triggerFlicker(this.currentRoom || "hall", 2.8);
        this.ui.notify("RUN. It is here.", 3200);
        return true;
    }

    updateInteractionHint() {
        if (this.paused || this.ended) {
            this.ui.setHint("");
            return;
        }
        this.player.getForward(this.tempForward);
        const interaction = this.world.getInteraction(this.player.camera.position, this.tempForward);
        this.ui.setHint(interaction?.label || "");
    }

    dropBattery() {
        if (this.paused || this.ended || this.transitioning || this.player.hidden) return;
        this.player.getForward(this.tempForward);
        const item = this.world.dropBattery(this.camera.position, this.tempForward);
        this.ui.notify(item ? "Battery dropped. The impact carries." : "You have no spare battery to drop.", 2400);
    }

    interact() {
        if (this.paused || this.ended || this.transitioning) return;
        if (this.world.hiding) {
            const spot = HIDING_SPOTS.find((entry) => entry.id === this.world.hiding.spotId);
            const hiding = this.world.leaveHiding();
            if (hiding) {
                this.player.floorBaseY = ROOMS[spot?.room || this.currentRoom]?.baseY || 0;
                this.player.camera.position.set(...hiding.returnPosition);
                this.player.yaw = hiding.yaw;
                this.player.pitch = 0;
                this.player.height = 1.65;
                this.player.setHidden(false);
                this.player.applyRotation();
                this.ui.setHiding(null);
                this.audio.playCreak(this.camera.position, 0.3);
                this.jumpScares.maybeTrigger("behind", { intensity: 0.65 }, 0.25);
                this.saveNow();
            }
            return;
        }
        this.player.getForward(this.tempForward);
        const interaction = this.world.getInteraction(this.player.camera.position, this.tempForward);
        if (!interaction) return;
        if (interaction.type === "hide") {
            const spot = this.world.enterHiding(interaction.id);
            if (!spot) return;
            if (this.flashlight.on) this.flashlight.toggle();
            this.player.floorBaseY = ROOMS[spot.room].baseY;
            this.player.camera.position.set(...spot.position);
            this.player.yaw = spot.yaw;
            this.player.pitch = 0;
            this.player.setHidden(true, spot.id);
            this.player.applyRotation();
            this.ui.setHiding(spot);
            this.ui.notify("You hold still and listen.", 2200);
            this.saveNow();
            return;
        }
        const result = this.world.interact(interaction);
        if (!result) return;
        if (result.type === "stair") {
            this.transitioning = true;
            this.player.setEnabled(false);
            this.ui.setHint("");
            this.audio.playCreak(this.camera.position, 0.35);
            this.jumpScares.maybeTrigger("staircase", {
                position: this.camera.position,
                footY: ROOMS[result.stair.room].baseY,
                intensity: 0.8
            }, 0.4);
            this.player.beginStairTraversal(result.stair, () => {
                if (this.disposed || this.ended) return;
                this.currentRoom = result.stair.targetRoom;
                this.transitioning = false;
                this.player.setEnabled(true);
                this.world.ensureRoom(result.stair.targetRoom).catch(() => {});
                this.ui.notify(ROOMS[result.stair.targetRoom].name, 2200);
                this.updateObjective();
                this.updateHUD();
                this.saveNow();
            });
            return;
        }
        if (result.type === "puzzle") {
            this.pause(false);
            if (result.puzzle.type === "sequence") {
                this.ui.showSequence(result.puzzle, (answer) => {
                    if (this.world.solvePuzzle(result.id, answer)) {
                        this.ui.hideSequence();
                        this.audio.playCreak(this.camera.position, 0.8);
                        this.enemy.reactToSound(this.camera.position, 0.65, "puzzle");
                        this.ui.notify(result.puzzle.contains
                            ? "The mechanism releases. A hidden compartment opens."
                            : "The seal turns. A concealed door unlocks.", 3600);
                        this.updateObjective();
                        this.updateHUD();
                        this.saveNow();
                        this.requestResume();
                    } else {
                        this.audio.playKnock(this.camera.position, 0.5);
                        this.enemy.reactToSound(this.camera.position, 0.7, "puzzle");
                        this.ui.setSequenceMessage(answer.length === result.puzzle.answer.length
                            ? "The symbols resist. That order is wrong."
                            : `Set all ${result.puzzle.answer.length} symbols before turning the mechanism.`);
                    }
                }, () => {
                    this.ui.hideSequence();
                    this.requestResume();
                });
            } else {
                this.ui.showCabinet(result.cabinet, (code) => {
                    if (this.world.solveCabinet(result.id, code)) {
                        this.ui.hideCabinet();
                        this.audio.playPickup("key");
                        this.enemy.reactToSound(this.camera.position, 0.45, "puzzle");
                        this.ui.notify("The cabinet opens. Something metal shifts behind it.", 3400);
                        this.updateObjective();
                        this.updateHUD();
                        this.saveNow();
                        this.requestResume();
                    } else {
                        this.audio.playKnock(this.camera.position, 0.45);
                        this.enemy.reactToSound(this.camera.position, 0.55, "puzzle");
                        this.ui.setCabinetMessage(code.length === 3 ? "Wrong combination. The lock refuses to turn." : "Enter all three digits.");
                    }
                }, () => {
                    this.ui.hideCabinet();
                    this.requestResume();
                });
            }
            return;
        }
        this.ui.notify(result.message, 2800);
        this.updateObjective();
        this.updateHUD();
        this.saveNow();
        if (result.type === "pickup" && ["clue", "book"].includes(result.pickup.type)) {
            this.pause(false);
            this.ui.showNote(result.pickup, () => {
                this.ui.hideNote();
                this.requestResume();
            });
        }
    }

    handlePickup(pickup) {
        this.audio.playPickup(pickup.type);
        if (pickup.type === "battery") this.flashlight.addBattery();
        if (["clue", "book"].includes(pickup.type)) {
            this.jumpScares.maybeTrigger("room", { intensity: 0.55 }, 0.18);
        }
        this.updateObjective();
        this.updateHUD();
        this.saveNow();
    }

    handleDoorChange(id, open) {
        const door = DOORS.find((entry) => entry.id === id);
        if (!door) return;
        const doorX = door.axis === "x" ? door.center : door.fixed;
        const doorZ = door.axis === "x" ? door.fixed : door.center;
        const doorY = (ROOMS[door.room]?.baseY || 0) + 1;
        const playerDistance = Math.hypot(doorX - this.player.camera.position.x, doorY - this.player.camera.position.y, doorZ - this.player.camera.position.z);
        if (playerDistance < 9) this.audio.playDoor(open, { x: doorX, y: doorY, z: doorZ });
        if (open && playerDistance < 7) {
            this.jumpScares.maybeTrigger("door", {
                position: { x: doorX, y: doorY, z: doorZ },
                footY: ROOMS[door.room]?.baseY || 0,
                intensity: door.hidden ? 0.9 : 0.6
            }, door.hidden ? 0.45 : 0.16);
        }
        const enemyDistance = Math.hypot(doorX - this.enemy.position.x, doorY - this.enemy.position.y, doorZ - this.enemy.position.z);
        if (open && enemyDistance > 2.2) {
            this.enemy.reactToSound({ x: doorX, y: doorY, z: doorZ }, door.hidden ? 0.7 : 0.5, "door");
        }
        if (open && id === "cellarPanel") this.enterPanelPassage();
        this.updateObjective();
        this.saveNow();
        this.advanceDayIfReady(id, open);
    }

    enterPanelPassage() {
        if (this.transitioning || !this.world) return;
        this.transitioning = true;
        this.currentRoom = "storage";
        this.player.teleport([-5, 1.65, -16.5], Math.PI, "storage");
        this.audio.setRoom("storage");
        this.world.ensureRoom("storage")
            .catch(() => {})
            .finally(() => { this.transitioning = false; });
        this.ui.notify("You squeeze through the loose panel into the storage room.", 2600);
    }

    advanceDayIfReady(doorId, open) {
        if (!open || this.transitioning || this.day >= 4) return;
        const milestones = {
            bedroomDoor: 2,
            cellarDoor: 3,
            archiveDoor: 4
        };
        const nextDay = milestones[doorId];
        if (!nextDay || nextDay !== this.day + 1) return;
        this.transitioning = true;
        this.paused = true;
        this.stopLoop();
        this.player.setEnabled(false);
        this.enemy.setEnabled(false);
        this.audio.setPaused(true);
        if (document.pointerLockElement === this.canvas) document.exitPointerLock();

        this.day = nextDay;
        if (this.world) this.world.currentDay = nextDay;
        this.dayElapsed = 0;
        this.autosaveTimer = 0;
        const checkpoint = getDayCheckpoint(nextDay);
        this.checkpoint = {
            position: [...checkpoint.position],
            yaw: checkpoint.yaw,
            room: checkpoint.room
        };
        this.dayCheckpoint = {
            position: [...checkpoint.position],
            yaw: checkpoint.yaw,
            room: checkpoint.room
        };
        this.currentRoom = checkpoint.room;
        this.player.reset(checkpoint);
        this.enemy.reset();
        this.jumpScares.clear();
        this.appearances.restore(this.appearances.serialize());
        this.horrorDirector = new HorrorDirector({
            difficulty: this.settings.difficulty,
            encounterAt: getDayEncounterTime(nextDay)
        });
        this.horrorState = {
            stage: this.horrorDirector.stage,
            threat: this.horrorDirector.threat,
            remaining: this.horrorDirector.remaining
        };
        this.audio.setThreat(0);
        this.flashlight.setThreat(0);
        this.world.setThreat(0);
        this.ui.setDay(nextDay);
        this.ui.setHint("");
        this.updateObjective();
        this.updateHUD();
        this.saveNow();
        const roomReady = this.world.ensureRoom(checkpoint.room).catch(() => {});
        this.ui.showDayTransition(nextDay, async () => {
            await roomReady;
            this.ui.hideDayTransition();
            this.awaitingEntry = true;
            this.ui.showClickToPlay(() => this.enterGame(), this.touchMode);
        });
    }

    handleRoomChange(roomId) {
        this.currentRoom = roomId;
        this.audio?.setRoom?.(roomId);
        if (this.checkpoint.room !== roomId && this.enemy.state !== "chase") {
            this.checkpoint = {
                position: [...ROOMS[roomId].checkpoint],
                yaw: this.player.yaw,
                room: roomId
            };
            this.saveNow();
            this.ui.notify(`Checkpoint reached: ${ROOMS[roomId].name}.`, 2600);
        }
    }

    updateObjective() {
        const inventory = this.world.inventory;
        const unlocked = (id) => this.world.doorStates[id].unlocked;
        const complete = (id, condition) => {
            if (condition) this.world.objectives.add(id);
        };
        complete("find-brass-key", inventory.keys.includes("brassKey"));
        complete("unlock-bedroom", unlocked("bedroomDoor"));
        complete("find-iron-key", inventory.keys.includes("ironKey"));
        complete("unlock-cellar", unlocked("cellarDoor"));
        complete("find-copper-key", inventory.keys.includes("copperKey"));
        complete("unlock-kitchen", unlocked("kitchenDoor"));
        complete("find-silver-key", inventory.keys.includes("silverKey"));
        complete("unlock-archive", unlocked("archiveDoor"));
        complete("solve-archive-cabinet", this.world.puzzles.archiveCabinet === true);
        complete("find-rusted-key", inventory.keys.includes("rustedKey"));
        complete("find-ritual-book", inventory.books.includes("ritualBook"));
        complete("solve-library-order", this.world.puzzles.libraryOrder === true);
        complete("find-rain-ledger", inventory.books.includes("rainLedger"));
        complete("solve-observatory", this.world.puzzles.observatorySymbols === true);
        complete("collect-books", inventory.books.length === 5);
        complete("unlock-exit", unlocked("exitDoor"));
        complete("escape", this.ended && this.scene.userData.victory === true);

        const objective = getObjective({
            day: this.day,
            inventory,
            unlockedDoors: Object.keys(this.world.doorStates).filter(unlocked),
            puzzles: this.world.puzzles,
            pickupLayout: this.world.pickupLayout
        });
        this.objectiveId = objective?.id || "escape";
        this.ui.setDay(this.day);
        this.ui.setObjective(objective?.text || "The next day is beginning.", inventory.clues.length);
    }

    updateHUD() {
        if (!this.flashlight || !this.world) return;
        this.ui.setFlashlight(this.flashlight.on, this.flashlight.battery);
        this.ui.setLives(this.lives);
        this.ui.setInventory(this.world.inventory);
        if (this.player && this.horrorState) {
            this.ui.setVitals(
                this.player.stamina,
                this.player.exhausted,
                this.horrorState.threat,
                this.horrorState.stage.id
            );
        }
    }

    snapshot() {
        if (!this.world || !this.player || !this.enemy || !this.flashlight) return null;
        const player = this.player.snapshot();
        const room = getRoomAt(player.position[0], player.position[2], player.position[1]) || this.currentRoom || "foyer";
        return {
            version: SAVE_VERSION,
            status: "active",
            savedAt: Date.now(),
            difficulty: this.settings.difficulty,
            day: this.day,
            lives: this.lives,
            dayElapsed: this.dayElapsed,
            scriptedAppearances: this.appearances?.serialize() || [],
            scareDirector: this.scareDirector?.serialize() || undefined,
            dayCheckpoint: {
                position: [...this.dayCheckpoint.position],
                yaw: this.dayCheckpoint.yaw,
                room: this.dayCheckpoint.room
            },
            horror: this.horrorDirector?.snapshot() || undefined,
            player: { ...player, room },
            ...this.world.serialize(),
            ...this.flashlight.snapshot(),
            elapsed: this.elapsed,
            checkpoint: {
                position: [...this.checkpoint.position],
                yaw: this.checkpoint.yaw,
                room: this.checkpoint.room
            },
            enemy: this.enemy.snapshot()
        };
    }

    saveNow() {
        if (this.disposed || !this.initialized) return null;
        const snapshot = this.snapshot();
        if (!snapshot) return null;
        if (this.ended && !this.scene.userData.victory) return this.saveManager.load();
        return this.scene.userData.victory
            ? this.saveManager.markCompleted(snapshot)
            : this.saveManager.save(snapshot);
    }

    gameOver() {
        if (this.ended || this.deathPending || this.disposed) return;
        this.ended = true;
        this.deathPending = true;
        const snapshot = this.snapshot();
        const restart = createCatchRestart(snapshot);
        const saved = restart
            ? this.saveManager.save(restart)
            : this.saveManager.markCompleted({ ...snapshot, lives: 0 });
        this.pendingRestart = restart;
        this.lives = restart?.lives ?? 0;
        this.ui.setLives(this.lives);
        this.audio.playAttack(this.enemy.position);
        this.pause(false);
        this.audio.setPaused(false);
        const fullReset = this.day === 4 && restart?.day === 1;
        this.ui.showDeath(() => {
            this.deathPending = false;
            if (this.disposed) return;
            this.audio.playStinger(false);
            this.ui.showEnd("gameover", {
                title: restart ? "IT FOUND YOU" : "NO LIVES REMAIN",
                eyebrow: !restart ? "THE HOUSE KEEPS YOU" : fullReset ? "THE FOURTH NIGHT ENDS THE RUN" : "THE HOUSE CLAIMS ANOTHER",
                description: !restart
                    ? "All three lives are gone. Begin a new run to enter the house again."
                    : fullReset
                        ? `Day 4 has fallen. The run resets to Day 1 with ${this.lives} lives remaining.`
                        : `Day ${this.day} begins again at its checkpoint. Your progression is retained and ${this.lives} lives remain.`,
                stats: [
                    ["DAY", `${this.day} / 4`],
                    ["LIVES", `${this.lives} / 3`],
                    ["TIME", this.ui.formatTime(this.elapsed)],
                    ["KEYS", `${this.world.inventory.keys.length} / 5`],
                    ["NOTES", `${this.world.inventory.clues.length} / 5`],
                    ["BOOKS", `${this.world.inventory.books.length} / 5`]
                ]
            }, restart ? [
                { label: fullReset ? "RESTART FROM DAY 1" : `RETRY DAY ${this.day}`, primary: true, onClick: () => this.retryCheckpoint() },
                { label: "MAIN MENU", onClick: () => this.returnToMenu() }
            ] : [
                { label: "START A NEW RUN", primary: true, onClick: () => {
                    this.returnToMenu();
                    window.startGame();
                } },
                { label: "MAIN MENU", onClick: () => this.returnToMenu() }
            ]);
            if (!saved) this.ui.notify(this.saveManager.lastError || "The restart state could not be saved.", 5200);
        });
    }

    async retryCheckpoint() {
        const save = this.pendingRestart || this.saveManager.load();
        if (!save) {
            this.returnToMenu();
            return;
        }
        this.ended = false;
        this.deathPending = false;
        this.paused = true;
        this.transitioning = false;
        this.scene.userData.victory = false;
        this.ui.hide(this.ui.endScreen);
        this.ui.showHUD();
        this.ui.showAreaLoading("RETURNING TO THE DAY CHECKPOINT...");
        ROOM_IDS.forEach((id) => this.world.unloadRoom(id));
        this.world.restore(save);
        this.enemy.reset();
        this.enemy.restore(save.enemy);
        this.jumpScares.clear();
        this.scareDirector.restore(save.scareDirector);
        this.appearances.restore(save.scriptedAppearances || []);
        this.enemy.group.visible = false;
        this.player.restore(save);
        this.flashlight.restore(save);
        this.day = save.day;
        if (this.world) this.world.currentDay = this.day;
        this.lives = Number.isInteger(save.lives) ? Math.max(0, Math.min(3, save.lives)) : 3;
        this.dayElapsed = save.dayElapsed;
        this.elapsed = save.elapsed;
        this.checkpoint = {
            position: [...save.checkpoint.position],
            yaw: save.checkpoint.yaw,
            room: save.checkpoint.room
        };
        this.dayCheckpoint = {
            position: [...save.dayCheckpoint.position],
            yaw: save.dayCheckpoint.yaw,
            room: save.dayCheckpoint.room
        };
        this.currentRoom = save.player.room;
        this.horrorDirector = new HorrorDirector({
            difficulty: this.settings.difficulty,
            encounterAt: getDayEncounterTime(save.day)
        });
        this.horrorDirector.setElapsed(save.dayElapsed);
        this.horrorState = {
            stage: this.horrorDirector.stage,
            threat: this.horrorDirector.threat,
            remaining: this.horrorDirector.remaining
        };
        this.world.setThreat(0);
        this.audio.setThreat(0);
        this.flashlight.setThreat(0);
        this.ui.setDay(save.day);
        this.ui.setLives(this.lives);
        this.ui.setHiding(null);
        await this.world.ensureRoom(save.player.room);
        if (this.disposed) return;
        this.pendingRestart = null;
        this.awaitingEntry = true;
        this.audio.setPaused(true);
        this.updateObjective();
        this.updateHUD();
        this.saveNow();
        this.ui.showClickToPlay(() => this.enterGame(), this.touchMode);
    }

    victory() {
        if (this.ended || this.disposed) return;
        this.ended = true;
        this.scene.userData.victory = true;
        this.pause(false);
        this.updateObjective();
        const snapshot = this.snapshot();
        const saved = this.saveManager.markCompleted(snapshot);
        this.audio.setPaused(false).then(() => this.audio.playStinger(true));
        this.ui.showEnd("victory", {
            title: "YOU ESCAPED",
            eyebrow: "THE DARK IS BEHIND YOU",
            description: "Cold air fills your lungs. Behind you, the house falls silent for the first time.",
            stats: [
                ["TIME", this.ui.formatTime(this.elapsed)],
                ["LIVES", `${this.lives} / 3`],
                ["KEYS", `${this.world.inventory.keys.length} / 5`],
                ["NOTES", `${this.world.inventory.clues.length} / 5`],
                ["BOOKS", `${this.world.inventory.books.length} / 5`]
            ]
        }, [
            { label: "RETURN TO MAIN MENU", primary: true, onClick: () => this.returnToMenu() },
            { label: "START A NEW GAME", onClick: () => {
                this.returnToMenu();
                window.startGame();
            } }
        ]);
        if (!saved) this.ui.notify(this.saveManager.lastError || "The completed game could not be saved.", 5200);
    }

    returnToMenu() {
        if (this.disposed) return;
        if (!this.ended) this.saveNow();
        this.dispose();
        this.options.onMenu?.();
    }

    dispose() {
        if (this.disposed) return;
        this.disposed = true;
        this.stopLoop();
        this.abort.abort();
        if (document.pointerLockElement === this.canvas) document.exitPointerLock();
        this.player?.dispose();
        this.enemy?.dispose();
        this.jumpScares?.dispose();
        this.flashlight?.dispose();
        this.world?.dispose();
        this.assetLoader?.dispose();
        this.audio?.dispose();
        if (this.renderer) {
            this.renderer.renderLists.dispose();
            this.renderer.dispose();
            this.renderer.forceContextLoss();
        }
        this.canvas?.remove();
        this.scene?.clear();
        this.initialized = false;
    }
}

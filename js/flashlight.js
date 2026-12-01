import * as THREE from "../vendor/three.module.js";
import { getDifficulty } from "./difficulty.js";

export class Flashlight {
    constructor(camera, settings, callbacks = {}) {
        this.camera = camera;
        this.settings = settings;
        this.callbacks = {
            onToggle: () => {},
            onEmpty: () => {},
            onLowBattery: () => {},
            ...callbacks
        };
        this.on = false;
        this.battery = 100;
        this.currentIntensity = 0;
        this.range = 34;
        this.angle = 0.5;
        this.maxIntensity = 90;
        this.brightness = 1;
        this.time = 0;
        this.threat = 0;
        this.lowBatteryWarned = false;

        this.light = new THREE.SpotLight(0xffe3bb, 0, this.range, this.angle, 0.52, 1.22);
        this.light.position.set(0.14, -0.13, -0.05);
        this.light.castShadow = settings.graphics !== "low";
        this.light.shadow.mapSize.set(settings.graphics === "high" ? 1536 : 1024, settings.graphics === "high" ? 1536 : 1024);
        this.light.shadow.camera.near = 0.12;
        this.light.shadow.camera.far = this.range;
        this.light.shadow.focus = 1;
        this.light.shadow.bias = -0.00022;
        this.light.shadow.normalBias = 0.018;
        this.light.shadow.radius = 2;
        this.target = new THREE.Object3D();
        this.target.position.set(0, -0.04, -6);
        this.light.target = this.target;
        this.camera.add(this.light, this.target);

        this.fillLight = new THREE.PointLight(0xb9c7d8, 0, 5.5, 2);
        this.fillLight.position.set(0, 0.1, -0.2);
        this.camera.add(this.fillLight);

        const radius = Math.tan(this.angle) * this.range;
        this.beamMaterial = new THREE.MeshBasicMaterial({
            color: 0xffe6bf,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending
        });
        this.beam = new THREE.Mesh(new THREE.ConeGeometry(radius, this.range, 28, 1, true), this.beamMaterial);
        this.beam.rotation.x = Math.PI / 2;
        this.beam.position.z = -this.range / 2;
        this.beam.visible = false;
        this.beam.renderOrder = 2;
        this.camera.add(this.beam);
        this.applySettings(settings);
    }

    applySettings(settings) {
        this.settings = settings;
        this.brightness = Math.max(0.6, Math.min(1.5, Number(settings.flashlightBrightness) || 1));
        this.light.castShadow = settings.graphics !== "low";
        const size = settings.graphics === "high" ? 1536 : 1024;
        this.light.shadow.mapSize.set(size, size);
        this.light.shadow.map?.dispose();
        this.light.shadow.map = null;
    }

    setThreat(value) {
        this.threat = Math.max(0, Math.min(1, value));
    }

    toggle() {
        if (!this.on && this.battery <= 0) {
            this.callbacks.onEmpty();
            return false;
        }
        this.on = !this.on;
        if (this.on && this.battery <= 20) this.callbacks.onLowBattery();
        this.callbacks.onToggle(this.on);
        return this.on;
    }

    addBattery() {
        this.battery = Math.min(100, this.battery + 38);
        if (this.battery > 20) this.lowBatteryWarned = false;
    }

    restore(save) {
        this.battery = save.battery;
        this.on = save.flashlight && this.battery > 0;
        this.currentIntensity = this.on ? 1 : 0;
        this.lowBatteryWarned = this.battery <= 20;
    }

    update(dt, context = {}) {
        this.time += dt;
        if (this.on) {
            const drain = 0.085 * getDifficulty(this.settings.difficulty).batteryDrain;
            this.battery = Math.max(0, this.battery - dt * drain);
            if (this.battery <= 20 && !this.lowBatteryWarned) {
                this.lowBatteryWarned = true;
                this.callbacks.onLowBattery();
            }
            if (this.battery <= 0) {
                this.on = false;
                this.callbacks.onEmpty();
                this.callbacks.onToggle(false);
            }
        }

        this.currentIntensity = THREE.MathUtils.damp(this.currentIntensity, this.on ? 1 : 0, 12, dt);
        const sway = context.moving ? Math.sin(this.time * (context.sprinting ? 11.5 : 8.2)) : Math.sin(this.time * 1.7);
        const swayAmount = context.moving ? (context.sprinting ? 0.11 : 0.055) : 0.018;
        this.target.position.x = sway * swayAmount;
        this.target.position.y = -0.04 + Math.cos(this.time * 6.7) * swayAmount * 0.45;
        this.beam.rotation.z = -sway * swayAmount * 0.22;

        const lowBattery = this.battery < 15 ? (15 - this.battery) / 15 : 0;
        const interference = Math.max(0, Math.sin(this.time * 23.7) * Math.sin(this.time * 7.1));
        const flicker = 1 - lowBattery * interference * 0.16 - this.threat * interference * 0.055;
        const lightning = Math.max(0, Math.min(1, Number(context.lightning) || 0));
        const intensity = this.currentIntensity * this.maxIntensity * this.brightness * flicker * (1 + lightning * 0.16);
        this.light.intensity = intensity;
        this.fillLight.intensity = this.currentIntensity * 0.42 * this.brightness + lightning * 0.25;
        this.beam.visible = this.currentIntensity > 0.015;
        this.beamMaterial.opacity = this.currentIntensity * 0.025 * this.brightness + lightning * 0.006;
    }

    snapshot() {
        return {
            flashlight: this.on,
            battery: this.battery
        };
    }

    dispose() {
        this.camera.remove(this.light, this.target, this.fillLight, this.beam);
        this.light.shadow.map?.dispose();
        this.beam.geometry.dispose();
        this.beamMaterial.dispose();
    }
}

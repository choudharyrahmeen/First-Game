import * as THREE from "../vendor/three.module.js";
import { getDifficulty } from "./difficulty.js";

const MAX_VOICES = 24;
const MAX_HRTF_VOICES = 8;

const DEFAULT_ACOUSTICS = {
    reverb: 0.18,
    muffle: 5200,
    drone: 1,
    wind: 1,
    rain: 0.022
};

const ROOM_ACOUSTICS = {
    foyer: { reverb: 0.24, muffle: 4800, drone: 1.0, wind: 0.95, rain: 0.02 },
    hall: { reverb: 0.26, muffle: 4300, drone: 1.05, wind: 1.0, rain: 0.02 },
    study: { reverb: 0.27, muffle: 3500, drone: 1.1, wind: 0.8, rain: 0.022 },
    living: { reverb: 0.24, muffle: 4100, drone: 1.0, wind: 0.9, rain: 0.02 },
    bedroom: { reverb: 0.21, muffle: 3900, drone: 1.0, wind: 0.75, rain: 0.018 },
    cellar: { reverb: 0.4, muffle: 2300, drone: 1.35, wind: 0.5, rain: 0.012 },
    kitchen: { reverb: 0.22, muffle: 4600, drone: 0.95, wind: 0.9, rain: 0.02 },
    corridor: { reverb: 0.31, muffle: 3700, drone: 1.08, wind: 1.05, rain: 0.018 },
    archive: { reverb: 0.28, muffle: 3300, drone: 1.12, wind: 0.7, rain: 0.02 },
    guestRoom: { reverb: 0.22, muffle: 4000, drone: 1.0, wind: 0.75, rain: 0.018 },
    storage: { reverb: 0.36, muffle: 2600, drone: 1.3, wind: 0.55, rain: 0.012 },
    garage: { reverb: 0.32, muffle: 2900, drone: 1.2, wind: 0.85, rain: 0.02 },
    upperHall: { reverb: 0.3, muffle: 3900, drone: 1.05, wind: 1.1, rain: 0.018 },
    upperNursery: { reverb: 0.24, muffle: 3700, drone: 1.05, wind: 0.8, rain: 0.016 },
    upperSuite: { reverb: 0.26, muffle: 4300, drone: 1.0, wind: 0.85, rain: 0.018 },
    upperBathroom: { reverb: 0.34, muffle: 5200, drone: 0.95, wind: 0.7, rain: 0.02 },
    upperCorridor: { reverb: 0.31, muffle: 3600, drone: 1.08, wind: 1.15, rain: 0.018 },
    portraitGallery: { reverb: 0.33, muffle: 4400, drone: 1.0, wind: 0.85, rain: 0.018 },
    linenRoom: { reverb: 0.24, muffle: 3400, drone: 1.0, wind: 0.7, rain: 0.015 },
    atticHall: { reverb: 0.28, muffle: 3100, drone: 1.1, wind: 1.3, rain: 0.016 },
    observatory: { reverb: 0.27, muffle: 6200, drone: 0.95, wind: 1.35, rain: 0.026 },
    atticBedroom: { reverb: 0.25, muffle: 3200, drone: 1.05, wind: 1.2, rain: 0.016 },
    thirdBathroom: { reverb: 0.34, muffle: 5400, drone: 0.95, wind: 0.75, rain: 0.02 },
    atticGallery: { reverb: 0.3, muffle: 3300, drone: 1.05, wind: 1.2, rain: 0.016 }
};

const OUTDOOR_ACOUSTICS = { reverb: 0.09, muffle: 9000, drone: 0.72, wind: 1.25, rain: 0.115 };

export class AudioManager {
    constructor(settings) {
        this.settings = settings;
        this.context = null;
        this.master = null;
        this.effects = null;
        this.acousticFilter = null;
        this.reverbSend = null;
        this.reverbGain = null;
        this.noiseBuffer = null;
        this.ambientNodes = [];
        this.activeVoices = new Set();
        this.voiceCounts = new Map();
        this.hrtfVoices = 0;
        this.paused = false;
        this.threat = 0;
        this.windGain = null;
        this.windFilter = null;
        this.whistleGain = null;
        this.droneGain = null;
        this.groanGain = null;
        this.rainGain = null;
        this.rainWashGain = null;
        this.chaseGain = null;
        this.chaseFilter = null;
        this.chaseDepth = null;
        this.outdoor = false;
        this.roomId = null;
        this.acoustics = DEFAULT_ACOUSTICS;
        this.weather = { rain: 1, wind: 0.55, lightning: 0 };
        this.listenerForward = new THREE.Vector3(0, 0, -1);
        this.listenerUp = new THREE.Vector3(0, 1, 0);
        this.listenerPosition = new THREE.Vector3();
        this.listenerReady = false;
        this.lastListenerWrite = -1;
        this.updateAccumulator = 0;
        this.heartbeatTimer = 1.4;
        this.ambientTimer = 7;
        this.roomWhisperTimer = 14;
    }

    async unlock() {
        if (!this.context) {
            const AudioContextClass = globalThis.window?.AudioContext || globalThis.window?.webkitAudioContext;
            if (!AudioContextClass) return false;
            this.context = new AudioContextClass();
            this.master = this.context.createGain();
            this.master.gain.value = this.settings.volume * 0.46;
            this.master.connect(this.context.destination);

            this.acousticFilter = this.context.createBiquadFilter();
            this.acousticFilter.type = "lowpass";
            this.acousticFilter.frequency.value = this.acoustics.muffle;
            this.acousticFilter.Q.value = 0.35;
            this.acousticFilter.connect(this.master);

            this.effects = this.context.createGain();
            this.effects.gain.value = 0.9;
            this.effects.connect(this.acousticFilter);

            const convolver = this.context.createConvolver();
            convolver.buffer = this.createImpulse(2.6);
            this.reverbGain = this.context.createGain();
            this.reverbGain.gain.value = this.acoustics.reverb;
            this.reverbSend = this.context.createGain();
            this.reverbSend.gain.value = 0.15;
            this.reverbSend.connect(convolver).connect(this.reverbGain).connect(this.acousticFilter);

            this.noiseBuffer = this.createNoiseBuffer(4);
            this.startAmbience();
            this.applyAcoustics(true);
        }
        if (this.context.state === "suspended") await this.context.resume();
        return this.context.state === "running";
    }

    createNoiseBuffer(seconds) {
        const length = Math.floor(this.context.sampleRate * seconds);
        const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
        const data = buffer.getChannelData(0);
        let last = 0;
        let brown = 0;
        for (let index = 0; index < length; index += 1) {
            const white = Math.random() * 2 - 1;
            last = (last + 0.025 * white) / 1.025;
            brown += white * 0.012;
            brown *= 0.998;
            data[index] = last * 2.7 + brown * 1.8;
        }
        return buffer;
    }

    createImpulse(seconds) {
        const length = Math.floor(this.context.sampleRate * seconds);
        const impulse = this.context.createBuffer(2, length, this.context.sampleRate);
        for (let channel = 0; channel < 2; channel += 1) {
            const data = impulse.getChannelData(channel);
            for (let index = 0; index < length; index += 1) {
                const progress = index / length;
                const decay = Math.pow(1 - progress, 2.6) * (1 - 0.55 * progress);
                const early = index < 900 && Math.random() < 0.0025 ? 0.9 : 0;
                data[index] = ((Math.random() * 2 - 1) * decay * 0.52) + early;
            }
        }
        return impulse;
    }

    createAmbientLoop(gainValue, filterType, frequency, q = 0.7) {
        const source = this.context.createBufferSource();
        source.buffer = this.noiseBuffer;
        source.loop = true;
        const filter = this.context.createBiquadFilter();
        filter.type = filterType;
        filter.frequency.value = frequency;
        filter.Q.value = q;
        const gain = this.context.createGain();
        gain.gain.value = gainValue;
        source.connect(filter).connect(gain).connect(this.master);
        source.start(0, Math.random() * 2.5);
        this.ambientNodes.push(source);
        return { source, filter, gain };
    }

    startAmbience() {
        this.droneGain = this.context.createGain();
        this.droneGain.gain.value = 0.055;
        this.droneGain.connect(this.master);
        const droneLayers = [
            { frequency: 27.5, type: "sine", detune: 0, gain: 0.8 },
            { frequency: 41.2, type: "sine", detune: -7, gain: 0.48 },
            { frequency: 55.0, type: "triangle", detune: 6, gain: 0.14 },
            { frequency: 82.4, type: "sine", detune: -12, gain: 0.06 }
        ];
        droneLayers.forEach((layer) => {
            const oscillator = this.context.createOscillator();
            oscillator.type = layer.type;
            oscillator.frequency.value = layer.frequency;
            oscillator.detune.value = layer.detune;
            const gain = this.context.createGain();
            gain.gain.value = layer.gain;
            oscillator.connect(gain).connect(this.droneGain);
            oscillator.start();
            this.ambientNodes.push(oscillator);
        });

        const droneLfo = this.context.createOscillator();
        droneLfo.frequency.value = 0.031;
        const droneLfoGain = this.context.createGain();
        droneLfoGain.gain.value = 0.016;
        droneLfo.connect(droneLfoGain).connect(this.droneGain.gain);
        droneLfo.start();
        this.ambientNodes.push(droneLfo);

        const groan = this.createAmbientLoop(0.014, "bandpass", 96, 5.5);
        this.groanGain = groan.gain;
        const groanLfo = this.context.createOscillator();
        groanLfo.frequency.value = 0.043;
        const groanLfoGain = this.context.createGain();
        groanLfoGain.gain.value = 0.01;
        groanLfo.connect(groanLfoGain).connect(this.groanGain.gain);
        groanLfo.start();
        this.ambientNodes.push(groanLfo);

        const wind = this.createAmbientLoop(0.062, "lowpass", 320, 0.8);
        this.windGain = wind.gain;
        this.windFilter = wind.filter;
        const windLfo = this.context.createOscillator();
        windLfo.frequency.value = 0.061;
        const windLfoGain = this.context.createGain();
        windLfoGain.gain.value = 0.025;
        windLfo.connect(windLfoGain).connect(this.windGain.gain);
        windLfo.start();
        this.ambientNodes.push(windLfo);
        const windFilterLfo = this.context.createOscillator();
        windFilterLfo.frequency.value = 0.017;
        const windFilterLfoGain = this.context.createGain();
        windFilterLfoGain.gain.value = 120;
        windFilterLfo.connect(windFilterLfoGain).connect(this.windFilter.frequency);
        windFilterLfo.start();
        this.ambientNodes.push(windFilterLfo);

        const whistle = this.createAmbientLoop(0.007, "bandpass", 780, 3.4);
        this.whistleGain = whistle.gain;
        const whistleLfo = this.context.createOscillator();
        whistleLfo.frequency.value = 0.093;
        const whistleLfoGain = this.context.createGain();
        whistleLfoGain.gain.value = 0.007;
        whistleLfo.connect(whistleLfoGain).connect(this.whistleGain.gain);
        whistleLfo.start();
        this.ambientNodes.push(whistleLfo);

        const rain = this.createAmbientLoop(0.012, "highpass", 1400, 0.6);
        this.rainGain = rain.gain;
        const rainWash = this.createAmbientLoop(0.011, "bandpass", 760, 0.45);
        this.rainWashGain = rainWash.gain;

        this.chaseFilter = this.context.createBiquadFilter();
        this.chaseFilter.type = "lowpass";
        this.chaseFilter.frequency.value = 220;
        this.chaseFilter.Q.value = 1.4;
        this.chaseGain = this.context.createGain();
        this.chaseGain.gain.value = 0.0001;
        this.chaseFilter.connect(this.chaseGain).connect(this.master);
        [46.2, 46.9, 61.7].forEach((frequency) => {
            const oscillator = this.context.createOscillator();
            oscillator.type = "sawtooth";
            oscillator.frequency.value = frequency;
            oscillator.detune.value = (Math.random() - 0.5) * 14;
            const gain = this.context.createGain();
            gain.gain.value = 0.25;
            oscillator.connect(gain).connect(this.chaseFilter);
            oscillator.start();
            this.ambientNodes.push(oscillator);
        });
        const chasePulse = this.context.createOscillator();
        chasePulse.frequency.value = 2.05;
        this.chaseDepth = this.context.createGain();
        this.chaseDepth.gain.value = 0.0001;
        chasePulse.connect(this.chaseDepth).connect(this.chaseGain.gain);
        chasePulse.start();
        this.ambientNodes.push(chasePulse);

        this.setThreat(this.threat, true);
        this.setEnvironment(this.outdoor, true);
    }

    canPlay() {
        return Boolean(this.context && this.context.state === "running" && this.master);
    }

    envelope(gain, now, duration, volume, attack = 0.025, release = 0.18) {
        const peak = Math.max(0.0001, volume);
        const attackTime = Math.min(attack, duration * 0.3);
        const releaseTime = Math.min(release, duration * 0.65);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(peak, now + attackTime);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * 0.32), now + Math.max(attackTime, duration - releaseTime));
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    }

    route(source, gain, options = {}) {
        if (!this.canPlay() || this.activeVoices.size >= MAX_VOICES) return false;
        const group = options.group;
        if (group) {
            const count = this.voiceCounts.get(group) || 0;
            if (count >= (options.groupLimit ?? 6)) return false;
        }
        let panner = null;
        let airFilter = null;
        let usedHrtf = false;
        if (options.position) {
            const dx = options.position.x - this.listenerPosition.x;
            const dy = (options.position.y ?? 0) - this.listenerPosition.y;
            const dz = options.position.z - this.listenerPosition.z;
            const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
            const maxDistance = options.maxDistance ?? 42;
            if (this.listenerReady && !options.ignoreDistance && distance > maxDistance) return false;
            if (distance > 0.8 || options.forceSpatial) {
                panner = this.context.createPanner();
                usedHrtf = options.hrtf !== false && this.hrtfVoices < MAX_HRTF_VOICES;
                panner.panningModel = usedHrtf ? "HRTF" : "equalpower";
                panner.distanceModel = "inverse";
                panner.refDistance = options.refDistance ?? 2.2;
                panner.maxDistance = maxDistance;
                panner.rolloffFactor = options.rolloff ?? 1.15;
                panner.positionX.value = options.position.x;
                panner.positionY.value = options.position.y ?? 0;
                panner.positionZ.value = options.position.z;
                gain.connect(panner);
                if (usedHrtf) this.hrtfVoices += 1;
                if (distance > 12 && options.air !== false) {
                    airFilter = this.context.createBiquadFilter();
                    airFilter.type = "lowpass";
                    airFilter.frequency.value = Math.max(720, 3400 - distance * 78);
                    airFilter.Q.value = 0.4;
                    panner.connect(airFilter);
                    airFilter.connect(this.effects);
                    airFilter.connect(this.reverbSend);
                } else {
                    panner.connect(this.effects);
                    panner.connect(this.reverbSend);
                }
            }
        }
        if (!panner) {
            gain.connect(this.effects);
            gain.connect(this.reverbSend);
        }
        if (group) this.voiceCounts.set(group, (this.voiceCounts.get(group) || 0) + 1);
        this.activeVoices.add(source);
        source.onended = () => {
            this.activeVoices.delete(source);
            if (group) {
                const count = (this.voiceCounts.get(group) || 1) - 1;
                if (count > 0) this.voiceCounts.set(group, count);
                else this.voiceCounts.delete(group);
            }
            if (usedHrtf) this.hrtfVoices = Math.max(0, this.hrtfVoices - 1);
            source.disconnect();
            gain.disconnect();
            panner?.disconnect();
            airFilter?.disconnect();
        };
        return true;
    }

    randomOffset(maxDuration) {
        const span = this.noiseBuffer ? this.noiseBuffer.duration : 3;
        return Math.random() * Math.max(0, span - Math.min(maxDuration, span) - 0.05);
    }

    playTone(frequency, duration, volume = 0.08, type = "sine", endFrequency = null, delay = 0, options = {}) {
        if (!this.canPlay()) return;
        const now = this.context.currentTime + delay;
        const oscillator = this.context.createOscillator();
        const gain = this.context.createGain();
        oscillator.type = type;
        oscillator.frequency.setValueAtTime(Math.max(1, frequency), now);
        if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), now + duration);
        this.envelope(gain, now, duration, volume, options.attack ?? 0.025, options.release ?? 0.18);
        oscillator.connect(gain);
        if (!this.route(oscillator, gain, options)) return;
        oscillator.start(now);
        oscillator.stop(now + duration + 0.05);
    }

    playNoise(duration, volume = 0.08, frequency = 900, delay = 0, options = {}) {
        if (!this.canPlay()) return;
        const now = this.context.currentTime + delay;
        const source = this.context.createBufferSource();
        source.buffer = this.noiseBuffer;
        const filter = this.context.createBiquadFilter();
        filter.type = options.filterType || "lowpass";
        filter.frequency.setValueAtTime(Math.max(20, frequency), now);
        if (options.endFrequency) filter.frequency.exponentialRampToValueAtTime(Math.max(20, options.endFrequency), now + duration);
        filter.Q.value = options.q ?? 0.7;
        const gain = this.context.createGain();
        this.envelope(gain, now, duration, volume, options.attack ?? 0.015, options.release ?? Math.min(0.3, duration * 0.5));
        source.connect(filter).connect(gain);
        if (!this.route(source, gain, options)) return;
        source.start(now, this.randomOffset(duration));
        source.stop(now + duration + 0.05);
    }

    playDrop(position = null) {
        this.playNoise(0.16, 0.15, 230, 0, {
            position,
            filterType: "lowpass",
            attack: 0.003,
            release: 0.12,
            group: "impact",
            groupLimit: 6
        });
        this.playTone(172, 0.2, 0.08, "triangle", 58, 0, { position, group: "impact", groupLimit: 6 });
        this.playNoise(0.08, 0.055, 2600, 0.045, {
            position,
            filterType: "highpass",
            group: "impact",
            groupLimit: 6
        });
        this.playNoise(0.05, 0.032, 3600, 0.12, {
            position,
            filterType: "highpass",
            group: "impact",
            groupLimit: 6
        });
    }

    playLightning(position = null, intensity = 1) {
        const volume = 0.11 * intensity;
        this.playNoise(0.18, volume, 6200, 0, {
            position,
            filterType: "highpass",
            attack: 0.001,
            release: 0.12,
            maxDistance: 70
        });
        this.playNoise(0.55, volume * 0.7, 1900, 0.03, {
            position,
            filterType: "bandpass",
            q: 0.35,
            attack: 0.006,
            release: 0.45,
            maxDistance: 70
        });
        this.playTone(74, 0.4, volume * 0.32, "triangle", 32, 0, { position, maxDistance: 70 });
    }

    playThunder(intensity = 1, position = null) {
        const strength = Math.max(0.2, Math.min(1, intensity));
        this.playNoise(4.6, 0.21 * strength, 160, 0, {
            position,
            filterType: "lowpass",
            endFrequency: 36,
            attack: 0.14,
            release: 3.1,
            maxDistance: 80,
            group: "thunder",
            groupLimit: 3
        });
        this.playTone(34, 3.6, 0.13 * strength, "sine", 19, 0.16, {
            position,
            attack: 0.22,
            release: 2.6,
            maxDistance: 80,
            group: "thunder",
            groupLimit: 3
        });
        this.playNoise(1.7, 0.075 * strength, 480, 0.7, {
            position,
            filterType: "bandpass",
            q: 0.45,
            attack: 0.03,
            release: 1.3,
            maxDistance: 80,
            group: "thunder",
            groupLimit: 3
        });
        this.playNoise(0.16, 0.06 * strength, 3200, 0.02, {
            position,
            filterType: "highpass",
            attack: 0.002,
            release: 0.12,
            maxDistance: 80,
            group: "thunder",
            groupLimit: 3
        });
    }

    playDrip(position = null, intensity = 1) {
        const base = 1150 + Math.random() * 700;
        this.playTone(base, 0.1, 0.034 * intensity, "sine", 380, 0, {
            position,
            attack: 0.002,
            release: 0.085,
            group: "drip",
            groupLimit: 5
        });
        this.playNoise(0.13, 0.02 * intensity, 2300, 0.02, {
            position,
            filterType: "bandpass",
            q: 2.6,
            group: "drip",
            groupLimit: 5
        });
        this.playNoise(0.35, 0.012 * intensity, 900, 0.07, {
            position,
            filterType: "bandpass",
            q: 0.8,
            group: "drip",
            groupLimit: 5
        });
    }

    playRattle(position = null, intensity = 1) {
        for (let index = 0; index < 5; index += 1) {
            this.playNoise(0.055 + Math.random() * 0.035, 0.03 * intensity, 1050 + index * 270 + Math.random() * 300, index * 0.075, {
                position,
                filterType: "bandpass",
                q: 4.6,
                attack: 0.003,
                release: 0.05,
                group: "rattle",
                groupLimit: 8
            });
        }
        this.playCreak(position, 0.42 * intensity);
    }

    playFootstep(sprint = false, crouch = false, position = null) {
        const variation = 0.86 + Math.random() * 0.28;
        const volume = (crouch ? 0.034 : sprint ? 0.16 : 0.092) * variation;
        const options = { position, group: "footstep", groupLimit: 4, hrtf: false };
        this.playTone(crouch ? 58 : sprint ? 66 : 76, 0.11, volume * 0.42, "sine", crouch ? 36 : 39, 0, {
            ...options,
            attack: 0.006,
            release: 0.12
        });
        this.playNoise(sprint ? 0.13 : 0.1, volume, crouch ? 360 : 280 + Math.random() * 150, 0, {
            ...options,
            filterType: "bandpass",
            q: 1.15,
            refDistance: 1.3,
            attack: 0.003,
            release: 0.085
        });
        if (!crouch && Math.random() < 0.22) this.playCreak(position, 0.12 + volume * 0.45);
        if (sprint) {
            this.playNoise(0.08, volume * 0.4, 1650, 0.05, {
                ...options,
                filterType: "highpass",
                release: 0.06
            });
            this.playNoise(0.19, volume * 0.18, 520, 0.02, {
                ...options,
                filterType: "bandpass",
                q: 0.5,
                attack: 0.03,
                release: 0.14
            });
        }
    }

    playBreath(intensity = 0.5, position = null) {
        const power = Math.min(1, Math.max(0, intensity));
        const volume = 0.022 + power * 0.068;
        const options = { position, group: "breath", groupLimit: 3, hrtf: false, refDistance: 1.2 };
        this.playNoise(0.55, volume, 520, 0, {
            ...options,
            filterType: "bandpass",
            endFrequency: 250,
            q: 0.7,
            attack: 0.12,
            release: 0.3
        });
        this.playNoise(0.3, volume * 0.44, 1250, 0.31, {
            ...options,
            filterType: "bandpass",
            endFrequency: 780,
            q: 0.9,
            attack: 0.05,
            release: 0.16
        });
        this.playTone(96, 0.52, volume * 0.24, "sine", 54, 0, { ...options, attack: 0.13, release: 0.26 });
        if (power > 0.7) {
            this.playNoise(0.16, volume * 0.2, 330, 0.16, {
                ...options,
                filterType: "bandpass",
                q: 5.5,
                attack: 0.02,
                release: 0.1
            });
        }
    }

    playDoor(opening = true, position = null) {
        const options = { position, group: "door", groupLimit: 4 };
        this.playNoise(0.68, 0.085, 470, 0, {
            ...options,
            filterType: "bandpass",
            endFrequency: 210,
            q: 0.55,
            attack: 0.02,
            release: 0.42
        });
        this.playTone(opening ? 124 : 92, 0.68, 0.05, "sawtooth", opening ? 40 : 70, 0, {
            ...options,
            attack: 0.03,
            release: 0.4
        });
        this.playTone(250 + Math.random() * 55, 0.42, 0.02, "triangle", opening ? 152 : 96, 0.08, options);
        this.playNoise(0.12, 0.06, 2800, 0.03, {
            ...options,
            filterType: "highpass",
            attack: 0.004,
            release: 0.08
        });
        this.playNoise(0.16, 0.125, 168, 0.5, { ...options, attack: 0.004, release: 0.14 });
    }

    playStorage(opening = true, material = "wood", position = null) {
        const options = { position, group: "storage", groupLimit: 4 };
        if (material === "drawer") {
            this.playNoise(opening ? 0.34 : 0.24, 0.055, 760, 0, {
                ...options,
                filterType: "bandpass",
                q: 0.65,
                attack: 0.02,
                release: 0.2
            });
            this.playTone(opening ? 92 : 70, 0.32, 0.032, "sawtooth", opening ? 56 : 94, 0.03, { ...options, release: 0.2 });
            this.playNoise(0.08, 0.085, 170, opening ? 0.3 : 0, { ...options, attack: 0.003, release: 0.1 });
            return;
        }
        if (material === "metal") {
            this.playTone(opening ? 304 : 254, 0.4, 0.04, "triangle", opening ? 480 : 186, 0, { ...options, release: 0.28 });
            this.playTone(opening ? 615 : 428, 0.26, 0.021, "sine", opening ? 540 : 328, 0.04, options);
            this.playNoise(0.12, 0.07, 1850, opening ? 0.18 : 0, { ...options, filterType: "highpass" });
            this.playNoise(0.2, 0.035, 2450, 0.05, { ...options, filterType: "bandpass", q: 2.5 });
            return;
        }
        this.playCreak(position, opening ? 0.6 : 0.44);
        this.playNoise(0.28, 0.055, material === "cabinet" ? 440 : 320, 0, {
            ...options,
            filterType: "bandpass",
            q: 0.6,
            attack: 0.025,
            release: 0.2
        });
        this.playTone(opening ? 80 : 66, 0.34, 0.046, "triangle", opening ? 100 : 46, 0.04, { ...options, release: 0.22 });
        this.playNoise(0.1, 0.09, 140, opening ? 0.3 : 0, { ...options, attack: 0.003, release: 0.1 });
    }

    playFlashlight(on) {
        this.playNoise(0.035, 0.075, 2700, 0, { filterType: "highpass", group: "ui", groupLimit: 3 });
        this.playTone(on ? 760 : 520, 0.055, 0.036, "square", on ? 500 : 740, 0, { group: "ui", groupLimit: 3 });
    }

    playPickup(type) {
        if (type === "key") {
            this.playTone(660 + Math.random() * 50, 0.2, 0.065, "sine", 880, 0, { group: "pickup", groupLimit: 5 });
            this.playTone(990, 0.3, 0.042, "sine", 1320, 0.1, { group: "pickup", groupLimit: 5 });
            this.playTone(1310, 0.22, 0.018, "triangle", 980, 0.3, { group: "pickup", groupLimit: 5 });
            this.playNoise(0.18, 0.028, 3400, 0, { filterType: "highpass", group: "pickup", groupLimit: 5 });
        } else if (type === "clue") {
            this.playNoise(0.26, 0.05, 1750, 0, { filterType: "bandpass", q: 0.5, group: "pickup", groupLimit: 5 });
            this.playNoise(0.22, 0.03, 2600, 0.12, { filterType: "highpass", group: "pickup", groupLimit: 5 });
            this.playTone(190, 0.4, 0.018, "sine", 145, 0, { group: "pickup", groupLimit: 5 });
        } else {
            this.playTone(420, 0.12, 0.05, "triangle", 620, 0, { group: "pickup", groupLimit: 5 });
            this.playTone(710, 0.08, 0.022, "sine", 520, 0.08, { group: "pickup", groupLimit: 5 });
            this.playNoise(0.1, 0.03, 230, 0, { attack: 0.003, release: 0.08, group: "pickup", groupLimit: 5 });
        }
    }

    playCreature(distance = 5, variant = "growl", position = null) {
        const volume = Math.max(0.03, 0.15 - distance * 0.0078);
        const options = {
            position,
            group: "creature",
            groupLimit: 4,
            hrtf: true,
            maxDistance: 52,
            refDistance: 2.4,
            rolloff: 1.05
        };
        if (variant === "breath") {
            this.playBreath(0.9, position);
            this.playTone(52, 0.95, volume * 0.55, "sawtooth", 30, 0, { ...options, attack: 0.1, release: 0.45 });
            this.playNoise(1.0, volume * 0.5, 260, 0, {
                ...options,
                filterType: "bandpass",
                q: 0.8,
                attack: 0.14,
                release: 0.4
            });
            return;
        }
        if (variant === "roar") {
            this.playTone(37, 1.7, volume * 1.15, "sine", 21, 0, { ...options, attack: 0.05, release: 0.7 });
            this.playTone(62, 1.4, volume * 0.95, "sawtooth", 29, 0.02, { ...options, attack: 0.06, release: 0.62 });
            this.playTone(66.4, 1.25, volume * 0.6, "sawtooth", 31, 0.05, { ...options, attack: 0.08, release: 0.58 });
            this.playTone(104, 0.95, volume * 0.42, "triangle", 46, 0.06, options);
            this.playNoise(1.55, volume * 1.05, 380, 0, {
                ...options,
                filterType: "bandpass",
                endFrequency: 170,
                q: 0.6,
                attack: 0.07,
                release: 0.7
            });
            this.playNoise(0.45, volume * 0.4, 1750, 0.1, {
                ...options,
                filterType: "bandpass",
                q: 2.2,
                attack: 0.02,
                release: 0.3
            });
            return;
        }
        const pitch = 42 + Math.random() * 20;
        this.playTone(pitch, 1.2, volume, "sawtooth", pitch * 0.46, 0, { ...options, attack: 0.07, release: 0.48 });
        this.playTone(pitch * 1.46 + 0.8, 1.02, volume * 0.45, "triangle", pitch * 0.6, 0.03, options);
        this.playTone(24, 0.95, volume * 0.5, "sine", 17, 0, options);
        this.playNoise(1.3, volume * 0.82, 235 + Math.random() * 100, 0, {
            ...options,
            filterType: "bandpass",
            endFrequency: 120,
            q: 0.8,
            attack: 0.09,
            release: 0.5
        });
        if (Math.random() < 0.32) {
            this.playNoise(0.28, volume * 0.45, 880, 0.24, {
                ...options,
                filterType: "bandpass",
                q: 4.2,
                attack: 0.01,
                release: 0.2
            });
        }
    }

    playWhisper(position = null, intensity = 1) {
        const volume = 0.038 * intensity;
        const options = {
            position,
            group: "whisper",
            groupLimit: 8,
            hrtf: true,
            maxDistance: 36,
            refDistance: 1.6
        };
        [430, 880, 1550, 2450].forEach((frequency, index) => {
            this.playNoise(0.36 + Math.random() * 0.3, volume * (1 - index * 0.16), frequency * (0.9 + Math.random() * 0.24), index * 0.16, {
                ...options,
                filterType: "bandpass",
                q: 6 + index,
                attack: 0.07,
                release: 0.2
            });
        });
        this.playTone(112 + Math.random() * 22, 0.95, volume * 0.34, "sine", 94, 0, options);
    }

    playKnock(position = null, intensity = 1) {
        const volume = 0.12 * intensity;
        const options = { position, group: "knock", groupLimit: 8, maxDistance: 40 };
        this.playTone(84 + Math.random() * 14, 0.18, volume, "triangle", 41, 0, { ...options, attack: 0.003, release: 0.14 });
        this.playNoise(0.16, volume * 0.7, 310, 0, { ...options, filterType: "bandpass", q: 0.9, release: 0.12 });
        this.playTone(88, 0.17, volume * 0.7, "triangle", 44, 0.31 + Math.random() * 0.09, options);
        this.playNoise(0.16, volume * 0.55, 300, 0.31, { ...options, filterType: "bandpass", q: 0.9 });
        if (intensity > 0.85) {
            this.playTone(92, 0.16, volume * 0.45, "triangle", 47, 0.7, options);
            this.playNoise(0.15, volume * 0.4, 290, 0.7, { ...options, filterType: "bandpass", q: 0.9 });
        }
    }

    playCreak(position = null, intensity = 1) {
        const start = 150 + Math.random() * 120;
        const options = { position, group: "creak", groupLimit: 5 };
        this.playTone(start, 1.25, 0.034 * intensity, "triangle", 46 + Math.random() * 30, 0, {
            ...options,
            attack: 0.2,
            release: 0.58
        });
        this.playTone(start * 1.43, 0.95, 0.012 * intensity, "sine", 62, 0.06, options);
        this.playNoise(1.3, 0.038 * intensity, 760, 0, {
            ...options,
            filterType: "bandpass",
            endFrequency: 210,
            q: 2.6,
            attack: 0.15,
            release: 0.62
        });
        this.playNoise(0.55, 0.014 * intensity, 1850, 0.12, {
            ...options,
            filterType: "bandpass",
            q: 6,
            attack: 0.08,
            release: 0.3
        });
    }

    playDistantFootsteps(position = null, intensity = 1) {
        const count = intensity > 0.65 ? 4 : 3;
        const options = { position, group: "distant", groupLimit: 10, maxDistance: 42, refDistance: 2 };
        for (let index = 0; index < count; index += 1) {
            const delay = index * 0.48;
            this.playNoise(0.13, 0.055 * intensity, 240 + Math.random() * 130, delay, {
                ...options,
                filterType: "lowpass",
                attack: 0.02,
                release: 0.09
            });
            this.playTone(52, 0.12, 0.026 * intensity, "sine", 33, delay, options);
            if (index % 2 === 0) {
                this.playNoise(0.22, 0.016 * intensity, 900, delay + 0.12, {
                    ...options,
                    filterType: "bandpass",
                    q: 2.4,
                    attack: 0.05,
                    release: 0.14
                });
            }
        }
    }

    playDistantScream(position = null, intensity = 1) {
        const base = 440 + Math.random() * 240;
        const options = { position, group: "distant", groupLimit: 10, maxDistance: 50, refDistance: 2 };
        this.playTone(base, 1.35, 0.03 * intensity, "triangle", base * 0.38, 0, {
            ...options,
            attack: 0.14,
            release: 0.6
        });
        this.playTone(base * 1.006, 1.3, 0.024 * intensity, "sawtooth", base * 0.4, 0.02, options);
        this.playTone(base * 1.48, 0.95, 0.013 * intensity, "sine", base * 0.66, 0.1, options);
        this.playNoise(1.2, 0.026 * intensity, 1750, 0, {
            ...options,
            filterType: "bandpass",
            q: 1.8,
            attack: 0.15,
            release: 0.55
        });
    }

    playHeartbeat(intensity = 1) {
        const power = Math.max(0.2, Math.min(1, intensity));
        const options = { group: "heart", groupLimit: 4, hrtf: false, ignoreDistance: true };
        this.playTone(46, 0.18, 0.11 * power, "sine", 27, 0, { ...options, attack: 0.008, release: 0.15 });
        this.playNoise(0.14, 0.024 * power, 120, 0, { ...options, filterType: "lowpass", attack: 0.005, release: 0.12 });
        this.playTone(42, 0.15, 0.075 * power, "sine", 25, 0.24, options);
        if (power > 0.6) {
            this.playNoise(0.1, 0.014 * power, 150, 0.24, { ...options, filterType: "lowpass" });
        }
    }

    playWarning() {
        this.playHeartbeat(0.9);
        this.playTone(196, 0.5, 0.03, "sine", 128, 0, { group: "warning", groupLimit: 3 });
        this.playTone(174, 0.7, 0.02, "triangle", 116, 0.05, { group: "warning", groupLimit: 3 });
        this.playNoise(0.42, 0.028, 900, 0, { filterType: "bandpass", q: 1.8, group: "warning", groupLimit: 3 });
    }

    playAttack(position = null) {
        this.playCreature(0, "roar", position);
        this.playNoise(0.55, 0.17, 1500, 0, {
            position,
            filterType: "highpass",
            attack: 0.004,
            release: 0.38,
            group: "stinger",
            groupLimit: 8
        });
        this.playTone(70, 0.8, 0.15, "sawtooth", 21, 0, { position, group: "stinger", groupLimit: 8 });
        this.playTone(118, 0.6, 0.07, "square", 43, 0.02, { position, group: "stinger", groupLimit: 8 });
    }

    playGameStart() {
        this.playTone(55, 2.4, 0.05, "sine", 38, 0, { group: "start", groupLimit: 4 });
        this.playTone(41, 3.1, 0.035, "triangle", 30, 0.2, { group: "start", groupLimit: 4 });
        this.playNoise(2.1, 0.034, 380, 0, { attack: 0.5, release: 1.1, group: "start", groupLimit: 4 });
        this.playNoise(0.9, 0.014, 2200, 0.4, { filterType: "highpass", attack: 0.2, release: 0.5, group: "start", groupLimit: 4 });
    }

    playStinger(victory = false) {
        if (victory) {
            this.playTone(220, 1.4, 0.075, "sine", 440, 0, { group: "stinger", groupLimit: 8 });
            this.playTone(330, 1.6, 0.048, "sine", 660, 0.2, { group: "stinger", groupLimit: 8 });
            this.playTone(494, 1.8, 0.026, "sine", 880, 0.42, { group: "stinger", groupLimit: 8 });
            this.playTone(164, 2.4, 0.028, "triangle", 82, 0, { group: "stinger", groupLimit: 8 });
        } else {
            this.playTone(108, 1.1, 0.17, "sawtooth", 26, 0, { group: "stinger", groupLimit: 8 });
            this.playTone(114, 1.0, 0.1, "sawtooth", 29, 0.015, { group: "stinger", groupLimit: 8 });
            this.playTone(43, 1.6, 0.13, "sine", 23, 0.1, { group: "stinger", groupLimit: 8 });
            this.playNoise(0.95, 0.13, 460, 0, {
                filterType: "bandpass",
                q: 0.7,
                attack: 0.008,
                release: 0.5,
                group: "stinger",
                groupLimit: 8
            });
            this.playNoise(0.55, 0.06, 2800, 0, {
                filterType: "highpass",
                attack: 0.002,
                release: 0.3,
                group: "stinger",
                groupLimit: 8
            });
        }
    }

    playScratch(position = null, intensity = 1) {
        for (let index = 0; index < 4; index += 1) {
            this.playNoise(0.1 + Math.random() * 0.08, 0.03 * intensity, 1600 + Math.random() * 1100, index * 0.13, {
                position,
                filterType: "bandpass",
                q: 5,
                attack: 0.006,
                release: 0.08,
                group: "scratch",
                groupLimit: 8,
                maxDistance: 34
            });
        }
    }

    resolveAcoustics() {
        if (this.outdoor) return OUTDOOR_ACOUSTICS;
        return ROOM_ACOUSTICS[this.roomId] || DEFAULT_ACOUSTICS;
    }

    applyAcoustics(immediate = false) {
        if (!this.context || !this.acousticFilter || !this.reverbGain) return;
        const now = this.context.currentTime;
        const timeConstant = immediate ? 0.001 : 0.6;
        this.acousticFilter.frequency.setTargetAtTime(this.acoustics.muffle, now, timeConstant);
        this.reverbGain.gain.setTargetAtTime(this.acoustics.reverb, now, timeConstant);
        this.reverbSend.gain.setTargetAtTime(0.12 + this.threat * 0.08, now, timeConstant);
        if (this.rainGain) this.rainGain.gain.setTargetAtTime(this.outdoor ? 0.105 : (this.acoustics.rain || 0.012), now, immediate ? 0.001 : 0.9);
        if (this.rainWashGain) this.rainWashGain.gain.setTargetAtTime(this.outdoor ? 0.05 : 0.008, now, immediate ? 0.001 : 0.9);
        if (this.whistleGain) this.whistleGain.gain.setTargetAtTime((this.outdoor ? 0.012 : 0.007) * this.acoustics.wind, now, timeConstant);
        if (this.groanGain) this.groanGain.gain.setTargetAtTime((this.outdoor ? 0.006 : 0.014) * this.acoustics.drone, now, timeConstant);
    }

    setRoom(roomId, immediate = false) {
        this.roomId = roomId;
        this.acoustics = this.resolveAcoustics();
        this.applyAcoustics(immediate);
        this.setThreat(this.threat, immediate);
    }

    setThreat(value, immediate = false) {
        const nextThreat = Math.max(0, Math.min(1, Number(value) || 0));
        const changed = Math.abs(nextThreat - this.threat) > 0.003;
        this.threat = nextThreat;
        if (!this.context || !this.windGain || !this.droneGain) return;
        if (!changed && !immediate) return;
        const now = this.context.currentTime;
        const timeConstant = immediate ? 0.001 : 0.5;
        const difficulty = getDifficulty(this.settings.difficulty);
        const intensity = this.threat * difficulty.directorIntensity;
        this.windGain.gain.setTargetAtTime((0.038 + intensity * 0.055) * this.acoustics.wind, now, timeConstant);
        this.windFilter.frequency.setTargetAtTime(300 + intensity * 470, now, timeConstant);
        this.droneGain.gain.setTargetAtTime((0.046 + intensity * 0.085) * this.acoustics.drone, now, timeConstant);
        if (this.reverbSend) this.reverbSend.gain.setTargetAtTime(0.12 + intensity * 0.12, now, timeConstant);
        if (this.chaseGain) this.chaseGain.gain.setTargetAtTime(Math.max(0.0001, intensity * 0.042), now, timeConstant);
        if (this.chaseDepth) this.chaseDepth.gain.setTargetAtTime(Math.max(0.0001, intensity * 0.018), now, timeConstant);
        if (this.chaseFilter) this.chaseFilter.frequency.setTargetAtTime(180 + intensity * 320, now, timeConstant);
    }

    setEnvironment(outdoor, immediate = false) {
        const nextOutdoor = Boolean(outdoor);
        if (nextOutdoor === this.outdoor && !immediate) return;
        this.outdoor = nextOutdoor;
        this.acoustics = this.resolveAcoustics();
        this.applyAcoustics(immediate);
        this.setThreat(this.threat, immediate);
    }

    ambientNoisePosition() {
        const angle = Math.random() * Math.PI * 2;
        const distance = 7 + Math.random() * 15;
        return {
            x: this.listenerPosition.x + Math.cos(angle) * distance,
            y: this.listenerPosition.y + (Math.random() * 1.8 - 0.7),
            z: this.listenerPosition.z + Math.sin(angle) * distance
        };
    }

    emitAmbientNoise(threat) {
        const position = this.ambientNoisePosition();
        const roll = Math.random();
        const intensity = 0.45 + threat * 0.4 + Math.random() * 0.25;
        if (roll < 0.26) {
            this.playWhisper(position, intensity * 0.8);
        } else if (roll < 0.44) {
            this.playCreak(position, intensity * 0.7);
        } else if (roll < 0.58) {
            this.playKnock(position, intensity * 0.55);
        } else if (roll < 0.72) {
            this.playDistantFootsteps(position, intensity * 0.65);
        } else if (roll < 0.82) {
            this.playScratch(position, intensity * 0.7);
        } else if (roll < 0.92) {
            this.playDistantScream(position, intensity * 0.45);
        } else {
            this.playDrip(position, intensity * 0.8);
        }
    }

    update(dt, outdoor = false, weather = null) {
        if (!this.canPlay()) return;
        if (weather) this.weather = weather;
        this.setEnvironment(outdoor);
        this.updateAccumulator += dt;
        if (this.updateAccumulator < 0.08) return;
        const step = this.updateAccumulator;
        this.updateAccumulator = 0;
        if (!this.windGain || !this.windFilter) return;
        const difficulty = getDifficulty(this.settings.difficulty);
        const intensity = this.threat * difficulty.directorIntensity;
        const wind = this.weather.wind ?? 0.55;
        const now = this.context.currentTime;
        this.windGain.gain.setTargetAtTime((0.03 + wind * 0.06 + intensity * 0.03) * this.acoustics.wind, now, 0.6);
        this.windFilter.frequency.setTargetAtTime(240 + wind * 520 + intensity * 210, now, 0.6);
        this.droneGain.gain.setTargetAtTime((0.045 + intensity * 0.09 + wind * 0.008) * this.acoustics.drone, now, 0.7);
        const rainLevel = Math.max(0, Math.min(1.4, this.weather.rain ?? 1));
        this.rainGain?.gain.setTargetAtTime((this.outdoor ? 0.105 : (this.acoustics.rain || 0.012)) * (0.55 + rainLevel * 0.55), now, 1.2);
        this.rainWashGain?.gain.setTargetAtTime((this.outdoor ? 0.05 : 0.008) * (0.6 + rainLevel * 0.5), now, 1.2);

        this.heartbeatTimer -= step;
        if (this.heartbeatTimer <= 0) {
            if (intensity > 0.34) {
                this.playHeartbeat(0.4 + intensity * 0.6);
                this.heartbeatTimer = Math.max(0.54, 1.5 - intensity * 0.9);
            } else {
                this.heartbeatTimer = 1.2;
            }
        }

        this.ambientTimer -= step;
        if (this.ambientTimer <= 0) {
            this.ambientTimer = Math.max(2.8, 5.2 + Math.random() * 8.5 - intensity * 3.2);
            if (this.listenerReady && Math.random() < 0.82) this.emitAmbientNoise(intensity);
        }

        this.roomWhisperTimer -= step;
        if (this.roomWhisperTimer <= 0) {
            this.roomWhisperTimer = 17 + Math.random() * 22;
            if (this.listenerReady && intensity > 0.15) {
                this.playWhisper(this.ambientNoisePosition(), 0.5 + intensity * 0.3);
            }
        }
    }

    updateListener(camera) {
        if (!this.context || !camera) return;
        camera.getWorldDirection(this.listenerForward);
        this.listenerUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
        this.listenerPosition.copy(camera.position);
        this.listenerReady = true;
        const now = this.context.currentTime;
        if (this.lastListenerWrite >= 0 && now - this.lastListenerWrite < 0.03) return;
        this.lastListenerWrite = now;
        const listener = this.context.listener;
        const position = this.listenerPosition;
        if (listener.positionX) {
            listener.positionX.setValueAtTime(position.x, now);
            listener.positionY.setValueAtTime(position.y, now);
            listener.positionZ.setValueAtTime(position.z, now);
            listener.forwardX.setValueAtTime(this.listenerForward.x, now);
            listener.forwardY.setValueAtTime(this.listenerForward.y, now);
            listener.forwardZ.setValueAtTime(this.listenerForward.z, now);
            listener.upX.setValueAtTime(this.listenerUp.x, now);
            listener.upY.setValueAtTime(this.listenerUp.y, now);
            listener.upZ.setValueAtTime(this.listenerUp.z, now);
        } else {
            listener.setPosition(position.x, position.y, position.z);
            listener.setOrientation(
                this.listenerForward.x, this.listenerForward.y, this.listenerForward.z,
                this.listenerUp.x, this.listenerUp.y, this.listenerUp.z
            );
        }
    }

    async setPaused(paused) {
        this.paused = paused;
        if (!this.context) return;
        if (paused && this.context.state === "running") await this.context.suspend();
        if (!paused && this.context.state === "suspended") await this.context.resume();
    }

    applySettings(settings) {
        this.settings = settings;
        if (this.master && this.context) {
            this.master.gain.setTargetAtTime(settings.volume * 0.46, this.context.currentTime, 0.05);
        }
        this.setThreat(this.threat, true);
    }

    dispose() {
        this.ambientNodes.forEach((node) => {
            try {
                node.stop();
            } catch {
                // The node may already have ended.
            }
        });
        this.activeVoices.forEach((node) => {
            try {
                node.stop();
            } catch {
                // The node may already have ended.
            }
        });
        this.ambientNodes.length = 0;
        this.activeVoices.clear();
        this.voiceCounts.clear();
        this.context?.close();
        this.context = null;
        this.master = null;
        this.effects = null;
        this.acousticFilter = null;
        this.reverbSend = null;
        this.reverbGain = null;
        this.windGain = null;
        this.windFilter = null;
        this.whistleGain = null;
        this.droneGain = null;
        this.groanGain = null;
        this.rainGain = null;
        this.rainWashGain = null;
        this.chaseGain = null;
        this.chaseFilter = null;
        this.chaseDepth = null;
    }
}

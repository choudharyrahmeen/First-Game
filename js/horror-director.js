import { getDifficulty, normalizeDifficulty } from "./difficulty.js";

export const FIRST_ENCOUNTER_TIME = 600;

const STAGES = [
    { id: "calm", label: "The house is quiet", remaining: Infinity, threat: 0.04 },
    { id: "distant", label: "Something beyond the walls", remaining: 600, threat: 0.14 },
    { id: "unease", label: "The house is listening", remaining: 420, threat: 0.3 },
    { id: "presence", label: "It is close", remaining: 240, threat: 0.53 },
    { id: "imminent", label: "Do not let it see you", remaining: 90, threat: 0.82 },
    { id: "encounter", label: "Run", remaining: 0, threat: 1 }
];

const EVENTS = {
    calm: [],
    distant: ["creak", "whisper", "distantKnock"],
    unease: ["creak", "whisper", "distantKnock", "breath", "distantFootsteps"],
    presence: ["creak", "breath", "distantFootsteps", "growl", "lightSurge", "distantScream"],
    imminent: ["heartbeat", "whisper", "growl", "distantFootsteps", "breath", "lightSurge"]
};

const INTERVALS = {
    calm: [40, 65],
    distant: [32, 49],
    unease: [21, 35],
    presence: [13, 23],
    imminent: [6, 11],
    encounter: [30, 45]
};

export class HorrorDirector {
    constructor({ difficulty = "medium", encounterAt = FIRST_ENCOUNTER_TIME, random = Math.random } = {}) {
        this.random = random;
        this.difficulty = normalizeDifficulty(difficulty);
        this.encounterAt = Math.max(0, encounterAt);
        this.elapsed = 0;
        this.appeared = false;
        this.stageIndex = 0;
        this.threat = STAGES[0].threat;
        this.nextEventAt = this.scheduleNext(0);
        this.lastEvent = null;
    }

    get profile() {
        return getDifficulty(this.difficulty);
    }

    get remaining() {
        return this.appeared ? 0 : Math.max(0, this.encounterAt - this.elapsed);
    }

    get stage() {
        return STAGES[this.stageIndex];
    }

    setDifficulty(difficulty) {
        this.difficulty = normalizeDifficulty(difficulty);
    }

    setElapsed(elapsed) {
        this.elapsed = Math.max(0, elapsed);
        this.appeared = this.elapsed >= this.encounterAt;
        this.stageIndex = this.appeared ? 5 : this.findStageIndex(this.remaining);
        this.threat = this.stage.threat;
        this.nextEventAt = this.scheduleNext(this.elapsed);
    }

    findStageIndex(remaining) {
        if (remaining <= 0) return 5;
        for (let index = STAGES.length - 2; index >= 1; index -= 1) {
            if (remaining <= STAGES[index].remaining) return index;
        }
        return 0;
    }

    scheduleNext(from) {
        const interval = INTERVALS[this.stage.id];
        const delay = interval[0] + this.random() * (interval[1] - interval[0]);
        return from + delay * this.profile.eventInterval;
    }

    chooseEvent() {
        const choices = EVENTS[this.stage.id];
        if (!choices.length) return null;
        let index = Math.floor(this.random() * choices.length);
        if (choices[index] === this.lastEvent && choices.length > 1) {
            index = (index + 1) % choices.length;
        }
        this.lastEvent = choices[index];
        return choices[index];
    }

    update(dt, context = {}) {
        if (this.appeared) {
            this.threat = Math.min(1, this.threat + dt * 0.08);
            return { stage: this.stage, threat: this.threat, remaining: 0, events: [], encounterDue: false };
        }

        this.elapsed += Math.max(0, dt);
        const previousStage = this.stageIndex;
        this.stageIndex = this.findStageIndex(this.remaining);
        const targetThreat = Math.min(1, this.stage.threat * this.profile.directorIntensity + (context.moving ? 0.035 : 0));
        this.threat += (targetThreat - this.threat) * (1 - Math.exp(-Math.max(0, dt) * 0.45));
        const events = [];

        if (this.stageIndex !== previousStage) {
            events.push({ type: "stage", stage: this.stage.id, intensity: this.threat });
        }

        if (this.remaining <= 0) {
            this.appeared = true;
            this.stageIndex = 5;
            this.threat = 1;
            events.push({ type: "encounter", stage: "encounter", intensity: 1 });
            this.nextEventAt = this.scheduleNext(this.elapsed);
            return { stage: this.stage, threat: this.threat, remaining: 0, events, encounterDue: true };
        }

        if (this.elapsed >= this.nextEventAt) {
            const type = this.chooseEvent();
            if (type) events.push({ type, stage: this.stage.id, intensity: this.threat });
            this.nextEventAt = this.scheduleNext(this.elapsed);
        }

        return {
            stage: this.stage,
            threat: this.threat,
            remaining: this.remaining,
            events,
            encounterDue: false
        };
    }

    triggerEncounter() {
        if (this.appeared) return false;
        this.appeared = true;
        this.stageIndex = 5;
        this.threat = 1;
        return true;
    }

    snapshot() {
        return {
            encounterAt: this.encounterAt,
            appeared: this.appeared
        };
    }
}

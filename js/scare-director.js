import { JUMPSCARE_CATEGORIES } from "./jumpscare-manager.js";

export const SCARE_WINDOW_SECONDS = 600;
export const SCARES_PER_WINDOW = 10;
const MINIMUM_GAP = 24;
const FIRST_SCARE_AT = 36;

function finiteNumber(value) {
    return typeof value === "number" && Number.isFinite(value);
}

function nextRandom(state) {
    let value = state >>> 0;
    value += 0x6d2b79f5;
    let result = value;
    result = Math.imul(result ^ (result >>> 15), result | 1);
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
    state = ((result ^ (result >>> 14)) >>> 0) || 1;
    return { state, value: state / 4294967296 };
}

export function normalizeScareState(value, fallbackElapsed = 0) {
    const elapsed = finiteNumber(value?.elapsed) ? Math.max(0, value.elapsed) : Math.max(0, fallbackElapsed);
    const history = Array.isArray(value?.history)
        ? value.history
            .filter((entry) => entry && JUMPSCARE_CATEGORIES.includes(entry.category) && finiteNumber(entry.at) && entry.at >= 0 && entry.at <= elapsed)
            .slice(-80)
            .map((entry) => ({ at: entry.at, category: entry.category, source: entry.source === "scripted" ? "scripted" : "triggered" }))
        : [];
    const bag = Array.isArray(value?.bag)
        ? [...new Set(value.bag.filter((category) => JUMPSCARE_CATEGORIES.includes(category)))]
        : [];
    return {
        elapsed,
        history,
        bag,
        nextAt: finiteNumber(value?.nextAt) ? Math.max(0, value.nextAt) : elapsed < FIRST_SCARE_AT ? FIRST_SCARE_AT : elapsed,
        randomState: finiteNumber(value?.randomState) ? value.randomState >>> 0 || 1 : (elapsed * 1000 + 1) >>> 0 || 1
    };
}

export class ScareDirector {
    constructor(jumpScares, options = {}) {
        this.jumpScares = jumpScares;
        this.getPosition = options.getPosition || (() => null);
        const state = normalizeScareState(options.state, options.elapsed);
        this.elapsed = state.elapsed;
        this.history = state.history;
        this.bag = state.bag;
        this.nextAt = state.nextAt;
        this.randomState = state.randomState;
    }

    random() {
        const result = nextRandom(this.randomState);
        this.randomState = result.state;
        return result.value;
    }

    record(event) {
        if (!event || !JUMPSCARE_CATEGORIES.includes(event.category)) return;
        this.history.push({
            at: this.elapsed,
            category: event.category,
            source: event.source === "scripted" ? "scripted" : "triggered"
        });
        this.history = this.history.filter((entry) => entry.at > this.elapsed - SCARE_WINDOW_SECONDS).slice(-80);
        this.nextAt = this.elapsed + MINIMUM_GAP + this.random() * 8;
    }

    update(dt, context = {}) {
        this.elapsed += Math.max(0, dt);
        if (this.elapsed < this.nextAt || this.jumpScares.active?.length) return null;
        if (!this.bag.length) {
            this.bag = [...JUMPSCARE_CATEGORIES];
            for (let index = this.bag.length - 1; index > 0; index -= 1) {
                const other = Math.floor(this.random() * (index + 1));
                [this.bag[index], this.bag[other]] = [this.bag[other], this.bag[index]];
            }
        }
        const category = this.bag.shift();
        const position = this.getPosition(category);
        if (!position) return null;
        const event = this.jumpScares.trigger(category, {
            force: true,
            position,
            footY: position.y,
            source: "director",
            duration: category === "flashlight" ? 0.32 : 2.2,
            intensity: 0.8 + this.random() * 0.45
        });
        return event;
    }

    serialize() {
        return {
            elapsed: this.elapsed,
            history: this.history.map((entry) => ({ ...entry })),
            bag: [...this.bag],
            nextAt: this.nextAt,
            randomState: this.randomState
        };
    }

    restore(value) {
        const state = normalizeScareState(value, this.elapsed);
        this.elapsed = state.elapsed;
        this.history = state.history;
        this.bag = state.bag;
        this.nextAt = state.nextAt;
        this.randomState = state.randomState;
    }
}

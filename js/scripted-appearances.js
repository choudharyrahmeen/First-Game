export const SCRIPTED_APPEARANCES = Object.freeze([
    {
        id: "day1-window",
        day: 1,
        at: 600,
        title: "THE FACE BEYOND THE GLASS",
        category: "window",
        entrance: "window",
        motion: "rise",
        duration: 3.8,
        sound: "window",
        intensity: 0.85
    },
    {
        id: "day2-stair",
        day: 2,
        at: 300,
        title: "THE DESCENDING WITNESS",
        category: "staircase",
        entrance: "below",
        motion: "crawl",
        duration: 4.4,
        sound: "stairs",
        intensity: 1
    },
    {
        id: "day3-behind",
        day: 3,
        at: 180,
        title: "THE ONE BEHIND",
        category: "behind",
        entrance: "behind",
        motion: "lurch",
        duration: 3.3,
        sound: "breath",
        intensity: 1.15
    },
    {
        id: "day4-door",
        day: 4,
        at: 120,
        title: "THE LAST THRESHOLD",
        category: "door",
        entrance: "door",
        motion: "glide",
        duration: 5,
        sound: "door",
        intensity: 1.3
    }
]);

export const APPEARANCE_IDS = SCRIPTED_APPEARANCES.map((appearance) => appearance.id);

export class ScriptedAppearanceManager {
    constructor(jumpScares, options = {}) {
        this.jumpScares = jumpScares;
        this.onAppearance = options.onAppearance || (() => {});
        this.getPosition = options.getPosition || (() => null);
        this.triggered = new Set(options.triggered || []);
        this.active = null;
    }

    update(_dt, context = {}) {
        if (this.active || !Number.isFinite(context.elapsed)) return null;
        const appearance = SCRIPTED_APPEARANCES.find((entry) => (
            entry.day === context.day
            && context.elapsed >= entry.at
            && !this.triggered.has(entry.id)
        ));
        if (!appearance) return null;
        const position = this.getPosition(appearance);
        if (!position) return null;
        const event = this.jumpScares.trigger(appearance.category, {
            force: true,
            position,
            footY: position.y,
            entrance: appearance.entrance,
            motion: appearance.motion,
            duration: appearance.duration,
            intensity: appearance.intensity,
            source: "scripted"
        });
        if (!event) return null;
        this.triggered.add(appearance.id);
        this.active = { ...appearance, remaining: appearance.duration };
        this.onAppearance(appearance, event.position);
        return { ...appearance, position: event.position.clone() };
    }

    tickDuration(dt) {
        if (!this.active) return;
        this.active.remaining -= dt;
        if (this.active.remaining <= 0) this.active = null;
    }

    serialize() {
        return [...this.triggered];
    }

    restore(ids = []) {
        this.triggered = new Set(ids.filter((id) => APPEARANCE_IDS.includes(id)));
        this.active = null;
    }
}

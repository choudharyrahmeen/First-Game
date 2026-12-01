const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export class Storm {
    constructor(random = Math.random) {
        this.random = random;
        this.time = 0;
        this.wind = 0.55;
        this.windTarget = 0.55;
        this.windTimer = 0;
        this.lightning = 0;
        this.lightningRemaining = 0;
        this.lightningDuration = 0.25;
        this.nextLightning = 7 + random() * 8;
        this.pendingThunder = null;
        this.interiorTimer = 3 + random() * 5;
        this.state = { rain: 1, wind: this.wind, lightning: 0 };
    }

    strike() {
        if (this.lightningRemaining > 0.04) return null;
        this.lightningDuration = 0.18 + this.random() * 0.22;
        this.lightningRemaining = this.lightningDuration;
        this.lightning = 1;
        this.state.lightning = 1;
        this.windTarget = clamp(this.windTarget + 0.18 + this.random() * 0.22, 0, 1.25);
        const delay = 0.85 + this.random() * 2.4;
        const intensity = 0.65 + this.random() * 0.35;
        this.pendingThunder = { remaining: delay, intensity };
        this.nextLightning = this.time + 14 + this.random() * 22;
        return { type: "lightning", intensity, thunderDelay: delay };
    }

    update(dt, { indoor = false } = {}) {
        const step = clamp(Number(dt) || 0, 0, 0.1);
        this.time += step;
        this.windTimer -= step;
        if (this.windTimer <= 0) {
            this.windTarget = 0.32 + this.random() * 0.78;
            this.windTimer = 1.8 + this.random() * 3.4;
        }
        this.wind += (this.windTarget - this.wind) * Math.min(1, step * 1.7);
        this.lightning = this.lightningRemaining > 0
            ? Math.pow(this.lightningRemaining / this.lightningDuration, 1.6)
            : 0;
        this.lightningRemaining = Math.max(0, this.lightningRemaining - step);
        this.state.rain = 1;
        this.state.wind = this.wind;
        this.state.lightning = this.lightning;

        const events = [];
        if (this.time >= this.nextLightning) {
            const strike = this.strike();
            if (strike) events.push(strike);
        }
        if (this.pendingThunder) {
            this.pendingThunder.remaining -= step;
            if (this.pendingThunder.remaining <= 0) {
                events.push({
                    type: "thunder",
                    intensity: this.pendingThunder.intensity
                });
                this.pendingThunder = null;
            }
        }
        if (indoor) {
            this.interiorTimer -= step;
            if (this.interiorTimer <= 0) {
                const type = this.random() > 0.42 ? "drip" : "rattle";
                events.push({ type, intensity: 0.35 + this.random() * 0.45 });
                this.interiorTimer = 5 + this.random() * 10;
            }
        }
        return events;
    }
}

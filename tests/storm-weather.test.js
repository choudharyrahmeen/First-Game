import assert from "node:assert/strict";
import test from "node:test";
import { Storm } from "../js/storm.js";

test("lightning and thunder share one delayed storm clock", () => {
    const storm = new Storm(() => 0.5);
    storm.nextLightning = 0;
    const first = storm.update(0.05, { indoor: false });
    assert.equal(first[0].type, "lightning");
    assert.equal(first[0].thunderDelay, 2.05);
    assert.equal(storm.state.lightning, 1);
    assert.equal(storm.update(0.5, { indoor: false }).some((event) => event.type === "thunder"), false);
    const thunder = [];
    for (let index = 0; index < 20; index += 1) {
        thunder.push(...storm.update(0.1, { indoor: false }));
    }
    assert.equal(thunder.some((event) => event.type === "thunder"), true);
    assert.equal(storm.pendingThunder, null);
});

test("wind changes continuously and interior weather emits real events", () => {
    const storm = new Storm(() => 0.5);
    storm.update(2, { indoor: false });
    assert.ok(storm.state.wind >= 0.32 && storm.state.wind <= 1.1);
    storm.interiorTimer = 0;
    const events = storm.update(0.05, { indoor: true });
    assert.ok(events.some((event) => event.type === "drip" || event.type === "rattle"));
    assert.equal(storm.state.rain, 1);
});

test("forced lightning respects the visual cooldown", () => {
    const storm = new Storm(() => 0.5);
    assert.equal(storm.strike().type, "lightning");
    assert.equal(storm.strike(), null);
    for (let index = 0; index < 3; index += 1) storm.update(0.1, { indoor: false });
    assert.equal(storm.strike().type, "lightning");
});

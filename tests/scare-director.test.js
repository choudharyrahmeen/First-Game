import assert from "node:assert/strict";
import test from "node:test";
import { JUMPSCARE_CATEGORIES } from "../js/jumpscare-manager.js";
import { ScareDirector } from "../js/scare-director.js";
import { createNewSave, normalizeSave } from "../js/save-manager.js";

function makeDirector(state) {
    const events = [];
    const jumpScares = {
        active: [],
        trigger(category, context) {
            const event = { category, source: context.source, position: context.position, at: director.elapsed };
            events.push(event);
            jumpScares.active.push({ duration: context.duration || 1 });
            director.record(event);
            return event;
        }
    };
    const director = new ScareDirector(jumpScares, {
        state,
        getPosition: () => ({ x: 0, y: 0, z: 0 })
    });
    return { director, events, jumpScares };
}

function advance(director, jumpScares, seconds) {
    for (let elapsed = 0; elapsed < seconds; elapsed += 0.1) {
        director.update(0.1);
        jumpScares.active.forEach((effect) => { effect.duration -= 0.1; });
        jumpScares.active = jumpScares.active.filter((effect) => effect.duration > 0);
    }
}

test("each active ten-minute window receives at least ten distinct scares", () => {
    const { director, events, jumpScares } = makeDirector();
    advance(director, jumpScares, 600);
    assert.ok(events.length >= 10);
    assert.deepEqual([...new Set(events.map((event) => event.category))].sort(), [...JUMPSCARE_CATEGORIES].sort());
    const firstTen = events.slice(0, 10);
    assert.equal(new Set(firstTen.map((event) => event.category)).size, 10);
    assert.ok(firstTen.every((event) => event.at <= 600));
    for (let index = 1; index < firstTen.length; index += 1) {
        assert.ok(firstTen[index].at - firstTen[index - 1].at >= 24);
    }
    advance(director, jumpScares, 600);
    const secondWindow = events.filter((event) => event.at > 600 && event.at <= 1200);
    assert.ok(secondWindow.length >= 10);
    assert.equal(new Set(secondWindow.map((event) => event.category)).size, 10);
});

test("director does not advance while gameplay is paused and ignores blocked active effects", () => {
    const { director, events, jumpScares } = makeDirector();
    advance(director, jumpScares, 34);
    assert.equal(events.length, 0);
    const elapsed = director.elapsed;
    advance(director, jumpScares, 2);
    assert.equal(events.length, 1);
    jumpScares.active.push({ duration: 100 });
    advance(director, jumpScares, 50);
    assert.equal(events.length, 1);
    assert.ok(Math.abs(director.elapsed - elapsed - 52) < 0.001);
});

test("scripted appearances count toward quota and director state restores exactly", () => {
    const { director, events, jumpScares } = makeDirector();
    advance(director, jumpScares, 40);
    director.record({ category: "window", source: "scripted" });
    const state = director.serialize();
    const restored = makeDirector(state);
    assert.deepEqual(restored.director.serialize(), state);
    assert.equal(restored.director.nextAt, director.nextAt);
    assert.equal(restored.director.history.at(-1).source, "scripted");
    assert.ok(events.length >= 1);
});

test("scare history and category bag survive save normalization", () => {
    const save = createNewSave();
    save.elapsed = 400;
    save.scareDirector = {
        elapsed: 400,
        history: [
            { at: 390, category: "window", source: "scripted" },
            { at: 10000, category: "invalid", source: "triggered" }
        ],
        bag: ["door", "door", "not-real"],
        nextAt: 425,
        randomState: 12345
    };
    const normalized = normalizeSave(save);
    assert.deepEqual(normalized.scareDirector.history, [{ at: 390, category: "window", source: "scripted" }]);
    assert.deepEqual(normalized.scareDirector.bag, ["door"]);
    assert.equal(normalized.scareDirector.nextAt, 425);
    assert.equal(normalized.scareDirector.randomState, 12345);
});

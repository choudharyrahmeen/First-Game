import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("official branding appears on every identity screen and the favicon", () => {
    const index = read("index.html");
    const ui = read("js/ui-manager.js");
    assert.match(index, /<title>BEHIND THE DARK<\/title>/);
    assert.match(index, /rel="icon"[^>]+href="\.\/assets\/behind-the-dark\.svg"/);
    assert.match(index, /class="brand-logo menu-brand"/);
    assert.match(read("style.css"), /url\("menu-bg\.jpg"\)/);
    assert.equal((ui.match(/class="brand-logo /g) || []).length, 6);
    for (const id of ["loading-screen", "click-to-play", "pause-screen", "death-screen", "day-transition", "end-screen"]) {
        const start = ui.indexOf(`id="${id}"`);
        assert.ok(start >= 0, `${id} exists`);
        assert.match(ui.slice(start, start + 900), /class="brand-logo /, `${id} has branding`);
    }
    const logo = read("assets/behind-the-dark.svg");
    assert.match(logo, /<title id="title">BEHIND THE DARK<\/title>/);
    assert.match(logo, /viewBox="0 0 1000 150"/);
    assert.doesNotMatch(logo, /(?:href|src)=["']https?:\/\//);
    assert.ok(existsSync(new URL("../assets/behind-the-dark.svg", import.meta.url)));
});

test("branding does not replace the existing menu styling or controls", () => {
    const index = read("index.html");
    const css = read("style.css");
    assert.match(css, /background-image:[\s\S]*url\("menu-bg\.jpg"\)/);
    assert.match(css, /color: #ff1717/);
    for (const label of ["NEW GAME", "CONTINUE", "SETTINGS", "EXIT GAME"]) {
        assert.match(index, new RegExp(`>\\s*${label}\\s*<`));
    }
});

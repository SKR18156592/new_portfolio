// Structural checks on index.html, so a hand edit can't silently break navigation,
// accessibility hooks or the page's security rules.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);

test("every id is unique", () => {
    const seen = new Set();
    const dupes = ids.filter((id) => (seen.has(id) ? true : (seen.add(id), false)));
    assert.deepEqual(dupes, []);
});

test("every in-page link points at an element that exists", () => {
    const targets = [...html.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
    const missing = targets.filter((t) => !ids.includes(t));
    assert.deepEqual(missing, []);
});

test("aria references point at elements that exist", () => {
    const refs = [...html.matchAll(/aria-(?:controls|labelledby|describedby)="([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/));
    const missing = refs.filter((r) => !ids.includes(r));
    assert.deepEqual(missing, []);
});

test("no inline scripts or inline event handlers (the CSP forbids them)", () => {
    const inlineScripts = [...html.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*type="application\/ld\+json")[^>]*>/g)];
    assert.equal(inlineScripts.length, 0, "inline <script> found");
    assert.doesNotMatch(html, /\son[a-z]+="/, "inline on*= handler found");
});

test("every image has an alt attribute and explicit dimensions", () => {
    const imgs = [...html.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
    const bad = imgs.filter((tag) => !/\balt="/.test(tag) || !/\bwidth="/.test(tag) || !/\bheight="/.test(tag));
    assert.deepEqual(bad, []);
});

test("links that open a new tab use rel=noopener", () => {
    const bad = [...html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)].map((m) => m[0]).filter((tag) => !/rel="[^"]*noopener/.test(tag));
    assert.deepEqual(bad, []);
});

test("the page quotes the AI twin evaluation's real number of questions", () => {
    const { cases } = JSON.parse(readFileSync(new URL("../evals/ai-twin-cases.json", import.meta.url), "utf8"));
    const quoted = [...html.matchAll(/(\d+)(?:<\/span>)?\s+(?:<span[^>]*>)?(?:weekly )?(?:test )?questions/g)].map((m) => Number(m[1]));
    assert.ok(quoted.length >= 1, "expected the count in the AI twin card");
    assert.deepEqual([...new Set(quoted)], [cases.length]);

    // The write-up about the evaluation quotes the current count too ("26 questions",
    // "26-question"); historical scores like "23 out of 25" are left alone.
    const notesDir = new URL("../notes/", import.meta.url);
    const notes = readdirSync(notesDir).filter((f) => f.endsWith(".html")).map((f) => readFileSync(new URL(f, notesDir), "utf8")).join("\n");
    const noteCounts = [...notes.matchAll(/(\d+)[ -]questions?\b/g)].map((m) => Number(m[1]));
    assert.ok(noteCounts.length >= 2);
    assert.deepEqual([...new Set(noteCounts)], [cases.length]);
});

test("links to other pages on the site point at files that exist", async () => {
    const { existsSync } = await import("node:fs");
    // Folder links like /notes/ are served from that folder's index.html (as on Vercel).
    const paths = [...html.matchAll(/href="(\/[^"#?]*(?:\.(?:html|pdf|xml|txt)|\/))"/g)]
        .map((m) => m[1]).filter((p) => p !== "/").map((p) => (p.endsWith("/") ? `${p}index.html` : p));
    assert.ok(paths.length > 0);
    const missing = paths.filter((p) => !existsSync(new URL(`..${p}`, import.meta.url)));
    assert.deepEqual(missing, []);
});

test("the knowledge-base size quoted in the notes is within 20% of the real size", async () => {
    const { extractProfileText } = await import("../api/chat.js");
    const real = extractProfileText(html).length;
    const note = readFileSync(new URL("../notes/page-as-knowledge-base.html", import.meta.url), "utf8");
    const quoted = Number(note.match(/about ([\d,]+) characters/)?.[1].replace(/,/g, ""));
    assert.ok(quoted > 0, "no 'about N characters' in the note");
    assert.ok(Math.abs(real - quoted) / real <= 0.2, `note says ~${quoted} characters, page has ${real}`);
});

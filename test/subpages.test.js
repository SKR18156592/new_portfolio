// The same structural checks as page.test.js, for the case studies in projects/
// and the engineering notes in notes/.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const SITE = "https://sumankumarraj-portfolio.vercel.app";
const root = new URL("../", import.meta.url);
const pages = ["projects", "notes"].flatMap((dir) =>
    readdirSync(new URL(`${dir}/`, root)).filter((f) => f.endsWith(".html")).map((f) => `${dir}/${f}`));
const read = (path) => readFileSync(new URL(path, root), "utf8");
const sitemap = read("sitemap.xml");

test("there are case studies and notes to check", () => {
    assert.ok(pages.filter((p) => p.startsWith("projects/")).length >= 3);
    assert.ok(pages.filter((p) => p.startsWith("notes/")).length >= 4);
});

for (const page of pages) {
    const html = read(page);
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);

    test(`${page}: ids are unique and in-page links resolve`, () => {
        const seen = new Set();
        assert.deepEqual(ids.filter((id) => (seen.has(id) ? true : (seen.add(id), false))), []);
        const targets = [...html.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
        assert.deepEqual(targets.filter((t) => !ids.includes(t)), []);
    });

    test(`${page}: no inline scripts or event handlers, images have alt text, new tabs use noopener`, () => {
        assert.equal([...html.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*type="application\/ld\+json")[^>]*>/g)].length, 0);
        assert.doesNotMatch(html, /\son[a-z]+="/);
        const imgs = [...html.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
        assert.deepEqual(imgs.filter((tag) => !/\balt="/.test(tag)), []);
        const blank = [...html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)].map((m) => m[0]);
        assert.deepEqual(blank.filter((tag) => !/rel="[^"]*noopener/.test(tag)), []);
    });

    test(`${page}: links to other pages on the site point at files that exist`, () => {
        const paths = [...html.matchAll(/href="(\/[^"#?]*(?:\.(?:html|pdf|xml|txt)|\/))"/g)]
            .map((m) => m[1]).filter((p) => p !== "/").map((p) => (p.endsWith("/") ? `${p}index.html` : p));
        assert.deepEqual(paths.filter((p) => !existsSync(new URL(`.${p}`, root))), []);
    });

    test(`${page}: canonical URL is in the sitemap and the preview image exists`, () => {
        const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
        assert.ok(canonical, "no canonical link");
        assert.ok(sitemap.includes(`<loc>${canonical}</loc>`), `${canonical} missing from sitemap.xml`);
        for (const prop of ['property="og:image"', 'name="twitter:image"']) {
            const url = html.match(new RegExp(`<meta ${prop} content="([^"]+)"`))?.[1];
            assert.ok(url?.startsWith(`${SITE}/`), `${prop} missing or not on the site`);
            assert.ok(existsSync(new URL(`.${url.slice(SITE.length)}`, root)), `${url} does not exist`);
        }
    });
}

test("the AI twin case study quotes the evaluation's real number of cases", () => {
    const { cases } = JSON.parse(read("evals/ai-twin-cases.json"));
    // "26-case" and "26 cases"; the first run's score ("23 of 25 cases") is history and is left alone.
    const counts = [...read("projects/ai-twin.html").matchAll(/(?<!of )\b(\d+)(?:-case\b| cases\b)/g)].map((m) => Number(m[1]));
    assert.ok(counts.length >= 2);
    assert.deepEqual([...new Set(counts)], [cases.length]);
});

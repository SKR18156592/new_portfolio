// Checks the live site end to end and exits non-zero on any problem, so the scheduled
// GitHub Actions run fails (and GitHub emails the repo owner). Run locally: npm run health
//
// 1. The homepage and the engineering note load.
// 2. The AI twin answers a real question (this calls the model: a fraction of a cent).
// 3. The answer came through Upstash Redis, not the in-memory fallback, which is how
//    a broken Redis connection would otherwise go unnoticed.
const SITE = (process.env.SITE_URL || "https://sumankumarraj-portfolio.vercel.app").replace(/\/$/, "");
const QUESTION = "Health check: in one short sentence, what is Suman's current role?";
const SLOW_MS = 15000;

const problems = [];
const check = (ok, message) => {
    console.log(`${ok ? "ok  " : "FAIL"}  ${message}`);
    if (!ok) problems.push(message);
};

async function timed(promise) {
    const start = performance.now();
    const res = await promise;
    return { res, ms: Math.round(performance.now() - start) };
}

try {
    const { res: page, ms: pageMs } = await timed(fetch(`${SITE}/`, { signal: AbortSignal.timeout(SLOW_MS) }));
    const html = await page.text();
    check(page.ok && html.includes("Suman Kumar Raj"), `homepage loads (${page.status}, ${pageMs} ms)`);
} catch (err) {
    check(false, `homepage loads (${err.message})`);
}

try {
    const { res: note, ms: noteMs } = await timed(fetch(`${SITE}/notes/testing-my-ai-twin.html`, { signal: AbortSignal.timeout(SLOW_MS) }));
    const noteHtml = await note.text();
    check(note.ok && noteHtml.includes("How I test the AI twin"), `engineering note loads (${note.status}, ${noteMs} ms)`);
} catch (err) {
    check(false, `engineering note loads (${err.message})`);
}

try {
    const { res, ms } = await timed(fetch(`${SITE}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: SITE },
        body: JSON.stringify({ message: QUESTION }),
        signal: AbortSignal.timeout(SLOW_MS),
    }));
    const data = await res.json().catch(() => ({}));
    const reply = typeof data.reply === "string" ? data.reply.trim() : "";
    check(res.ok && reply.length > 0, `AI twin replies (${res.status}, ${ms} ms)`);
    if (reply) console.log(`      reply: ${reply.slice(0, 160)}`);

    const store = res.headers.get("x-ratelimit-store");
    check(store === "redis", `rate limit uses Upstash Redis (store: ${store ?? "header missing"})`);
} catch (err) {
    check(false, `AI twin replies (${err.message})`);
}

if (problems.length) {
    console.error(`\n${problems.length} problem(s) on ${SITE}:`);
    for (const p of problems) console.error(`  - ${p}`);
    process.exit(1);
}
console.log(`\nAll checks passed for ${SITE}.`);

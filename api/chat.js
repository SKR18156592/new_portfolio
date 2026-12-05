import OpenAI from "openai";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { readFileSync } from "node:fs";
import { createHmac, timingSafeEqual } from "node:crypto";
import path from "node:path";

const MAX_MESSAGE_LENGTH = 1000;
const MAX_HISTORY_MESSAGES = 8;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 10;

// Shared rate limiter backed by Upstash Redis, so the limit holds across all
// serverless instances. Accepts both Upstash's own env var names and the ones
// set by Vercel's Upstash integration. Without them, falls back to in-memory.
const redisUrl = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
// The check runs before every reply, so it must fail fast: the Redis client's default of
// five retries with exponential backoff adds about 4.5 s when Redis is unreachable.
const RATE_LIMIT_TIMEOUT_MS = 1000;
const sharedLimiter = redisUrl && redisToken
    ? new Ratelimit({
        redis: new Redis({ url: redisUrl, token: redisToken, retry: { retries: 1, backoff: () => 50 } }),
        limiter: Ratelimit.slidingWindow(RATE_LIMIT_MAX_REQUESTS, `${RATE_LIMIT_WINDOW_MS / 1000} s`),
        prefix: "portfolio-chat",
        timeout: RATE_LIMIT_TIMEOUT_MS,
    })
    : null;

// Returns whether the request is over the limit and which store decided it: "redis", or
// "memory" when Redis isn't configured or failed. The store is sent back as the
// X-RateLimit-Store header so the daily health check notices a silent fallback.
async function checkRateLimit(ip) {
    if (sharedLimiter) {
        try {
            const { success, reason } = await sharedLimiter.limit(ip);
            // On timeout the library allows the request; use the local limiter instead.
            if (reason !== "timeout") return { limited: !success, store: "redis" };
            console.error(`Upstash rate limit timed out after ${RATE_LIMIT_TIMEOUT_MS} ms, falling back to in-memory.`);
        } catch (err) {
            // Don't take the chat down if Redis is unreachable; use the local limiter instead.
            console.error("Upstash rate limit error, falling back to in-memory:", err);
        }
    }
    return { limited: isRateLimitedInMemory(ip), store: "memory" };
}

// Best-effort, per-instance limiter: serverless instances don't share memory,
// but this still stops a single client from hammering a warm instance.
const requestLog = new Map();

function isRateLimitedInMemory(ip) {
    const now = Date.now();
    const recent = (requestLog.get(ip) || []).filter(t => now - t < RATE_LIMIT_WINDOW_MS);
    recent.push(now);
    requestLog.set(ip, recent);

    if (requestLog.size > 5000) {
        for (const [key, times] of requestLog) {
            if (times.every(t => now - t >= RATE_LIMIT_WINDOW_MS)) requestLog.delete(key);
        }
    }
    return recent.length > RATE_LIMIT_MAX_REQUESTS;
}

// Requests are accepted from the site itself (same host) plus any origins in
// ALLOWED_ORIGINS (comma-separated, e.g. "https://sumanraj.dev,http://localhost:3000").
export function isAllowedOrigin(origin, host) {
    if (!origin) return false;
    const extra = (process.env.ALLOWED_ORIGINS || "").split(",").map(o => o.trim()).filter(Boolean);
    if (extra.includes(origin)) return true;
    try {
        return new URL(origin).host === host;
    } catch {
        return false;
    }
}

// The portfolio page is the single source of truth: its visible text becomes the
// assistant's knowledge base, so profile edits only ever happen in index.html.
let cachedProfile = null;

function decodeEntities(text) {
    return text
        .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
        .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
        .replace(/&nbsp;/g, " ")
        .replace(/&alpha;/g, "α")
        .replace(/&copy;/g, "©")
        .replace(/&bull;/g, "•")
        .replace(/&mdash;/g, "—")
        .replace(/&ndash;/g, "–")
        .replace(/&quot;/g, '"')
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&amp;/g, "&");
}

export function extractProfileText(html) {
    const main = html.match(/<main[\s\S]*?<\/main>/i)?.[0] || html;
    const text = main
        .replace(/<(script|style|svg|form)[\s\S]*?<\/\1>/gi, " ")
        .replace(/<!--[\s\S]*?-->/g, " ")
        .replace(/<a\s[^>]*href="(https?:\/\/[^"]+|mailto:[^"]+)"[^>]*>/gi, " [$1] ")
        .replace(/<(br|\/p|\/li|\/h[1-6]|\/div|\/section|\/article)\b[^>]*>/gi, "\n")
        .replace(/<[^>]+>/g, " ");

    return decodeEntities(text)
        .split("\n")
        // Closing inline tags like </strong> leave a space before punctuation ("systems .").
        .map(line => line.replace(/\s+/g, " ").replace(/ ([.,;:!?])(?=\s|$)/g, "$1").trim())
        .filter(Boolean)
        .join("\n");
}

function getProfileText() {
    if (!cachedProfile) {
        const html = readFileSync(path.join(process.cwd(), "index.html"), "utf8");
        cachedProfile = extractProfileText(html);
    }
    return cachedProfile;
}

// Each reply is returned with an HMAC over the (question, reply) pair. The browser
// sends earlier turns back as history, and only pairs with a valid signature are
// used, so a client can't put words in the assistant's mouth. CHAT_HISTORY_SECRET
// is optional; without it the OpenRouter key (already server-only) is the secret.
function historySecret() {
    return process.env.CHAT_HISTORY_SECRET || process.env.OPENROUTER_API_KEY || process.env.OPENAI_API_KEY || "";
}

export function signTurn(question, reply, secret = historySecret()) {
    return createHmac("sha256", secret).update(JSON.stringify([question, reply])).digest("hex");
}

function isValidSignature(question, reply, sig, secret) {
    if (typeof sig !== "string" || !secret) return false;
    const expected = Buffer.from(signTurn(question, reply, secret), "hex");
    const given = Buffer.from(sig, "hex");
    return given.length === expected.length && timingSafeEqual(given, expected);
}

// Earlier turns sent by the browser as [{ role: 'user' }, { role: 'assistant', sig }]
// pairs. Unsigned or tampered pairs are dropped, and the count and length are capped.
export function sanitizeHistory(history, secret = historySecret()) {
    if (!Array.isArray(history)) return [];
    const turns = [];
    for (let i = 0; i + 1 < history.length; i++) {
        const q = history[i];
        const a = history[i + 1];
        if (q?.role !== "user" || a?.role !== "assistant") continue;
        if (typeof q.content !== "string" || typeof a.content !== "string") continue;
        if (!isValidSignature(q.content, a.content, a.sig, secret)) continue;
        turns.push(
            { role: "user", content: q.content.slice(0, MAX_MESSAGE_LENGTH) },
            { role: "assistant", content: a.content.slice(0, MAX_MESSAGE_LENGTH) },
        );
        i++;
    }
    return turns.slice(-MAX_HISTORY_MESSAGES);
}

// Streams a reply as newline-delimited JSON so the chat can show it as it's written:
//   {"delta":"text"}  for each piece, then
//   {"done":true,"sig":"..."}  with the signature over the whole reply, or
//   {"error":"message"}  if the model fails part way (the client discards the partial reply).
// `chunks` is the model's stream (an async iterable of chat completion chunks).
const NO_REPLY = "Sorry, I couldn't generate a response.";
const STREAM_FAILED = "The reply was cut off. Please try again.";

export async function writeReplyStream(chunks, res, message, { secret = historySecret(), isAborted = () => false } = {}) {
    let reply = "";
    try {
        for await (const chunk of chunks) {
            const delta = chunk.choices?.[0]?.delta?.content;
            if (!delta) continue;
            reply += delta;
            res.write(JSON.stringify({ delta }) + "\n");
        }
        res.write(JSON.stringify(reply ? { done: true, sig: signTurn(message, reply, secret) } : { error: NO_REPLY }) + "\n");
    } catch (err) {
        // A visitor closing the chat aborts the request; nothing is listening then.
        if (isAborted()) return reply;
        console.error("OpenRouter stream error:", err);
        res.write(JSON.stringify({ error: STREAM_FAILED }) + "\n");
    } finally {
        res.end();
    }
    return reply;
}

export default async function handler(req, res) {
    const origin = req.headers.origin;
    const allowed = isAllowedOrigin(origin, req.headers.host);

    if (allowed) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }

    if (req.method === 'OPTIONS') return res.status(allowed ? 204 : 403).end();
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    if (!allowed) return res.status(403).json({ reply: "Requests from this origin are not allowed." });

    const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || 'unknown';
    const rateLimit = await checkRateLimit(ip);
    res.setHeader('X-RateLimit-Store', rateLimit.store);
    if (rateLimit.limited) {
        return res.status(429).json({ reply: "You're sending messages too quickly. Please wait a minute and try again." });
    }

    try {
        const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
        const message = body?.message?.trim();

        if (!message) {
            return res.status(400).json({ reply: "Please enter a message." });
        }
        if (message.length > MAX_MESSAGE_LENGTH) {
            return res.status(400).json({ reply: `Please keep your message under ${MAX_MESSAGE_LENGTH} characters.` });
        }

        // OPENAI_API_KEY is still read as a fallback so existing deployments keep working.
        const apiKey = process.env.OPENROUTER_API_KEY || process.env.OPENAI_API_KEY;
        if (!apiKey) {
            console.error("OPENROUTER_API_KEY is not set in the Vercel environment variables.");
            return res.status(503).json({ reply: "The assistant isn't configured yet. Please try again later." });
        }

        const openai = new OpenAI({
            apiKey: apiKey,
            baseURL: "https://openrouter.ai/api/v1",
        });

        // The model's training data predates some of the profile's dates, so without
        // today's date it treats past years (e.g. a 2025 graduation) as the future.
        const today = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

        const systemInstruction = `You are Suman Kumar Raj's exclusive professional AI twin on his portfolio website.

        Today's date is ${today}. Interpret every date in the knowledge base relative to today: anything that ended before today is in the past (e.g. a degree whose end year has passed is completed, so Suman has graduated, not "is expected to graduate").

        CRITICAL RESTRICTION:
        - You ONLY answer questions related to Suman Kumar Raj, his background, education, technical skills, projects, experience, accolades, and contact information.
        - If a user asks a general knowledge question, codes an unrelated programming problem, asks for creative writing, or tries to use you for any task outside of discussing Suman's professional profile, you must politely decline.
        - Refusal message template: "I am Suman Kumar Raj's dedicated professional AI twin, so I can only answer questions about Suman's background, skills, projects, and experience! Feel free to ask me anything about his work."
        - Only state facts found in the knowledge base below. If something isn't covered there, say you don't have that information and suggest contacting Suman directly.
        - Questions about using or trying Suman's own projects ARE in scope: for example how to install CodeBeat, where to try IronTrack, or how this AI twin was built. Answer them from the knowledge base; only decline tasks unrelated to Suman.

        Your knowledge base is the full text of Suman's portfolio website:
        <portfolio>
${getProfileText()}
        </portfolio>

        Response Guidelines:
        - Keep answers short, precise, and punchy (under 3-4 short sentences or quick bullet points unless asked for deep detail).
        - Use bold text for key metrics or titles. Maintain a professional tone speaking as Suman's AI assistant.`;

        const params = {
            model: "openai/gpt-4o-mini",
            messages: [
                { role: "system", content: systemInstruction },
                ...sanitizeHistory(body.history),
                { role: "user", content: message }
            ],
            temperature: 0.3, // Lowered temperature to minimize hallucinations & system drift
            max_tokens: 300,   // Prevents excessively long paragraphs
        };

        // The chat widget asks for a stream so replies appear as they're written; other
        // callers still get the whole reply as one JSON response.
        if (body.stream === true) {
            // Stop generating (and paying for) a reply nobody is waiting for.
            const controller = new AbortController();
            res.on("close", () => {
                if (!res.writableFinished) controller.abort();
            });
            const chunks = await openai.chat.completions.create({ ...params, stream: true }, { signal: controller.signal });
            res.writeHead(200, {
                "Content-Type": "application/x-ndjson; charset=utf-8",
                "Cache-Control": "no-cache, no-transform",
                "X-Accel-Buffering": "no",
            });
            await writeReplyStream(chunks, res, message, { isAborted: () => controller.signal.aborted });
            return;
        }

        const completion = await openai.chat.completions.create(params);
        const reply = completion.choices[0]?.message?.content;
        if (!reply) return res.status(502).json({ reply: NO_REPLY });
        return res.status(200).json({ reply, sig: signTurn(message, reply) });
    } catch (err) {
        console.error("OpenRouter API Error:", err);
        if (res.headersSent) return res.end();
        return res.status(502).json({ reply: `An error occurred while connecting to the assistant. Please try again later.` });
    }
}

import OpenAI from "openai";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { readFileSync } from "node:fs";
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
const sharedLimiter = redisUrl && redisToken
    ? new Ratelimit({
        redis: new Redis({ url: redisUrl, token: redisToken }),
        limiter: Ratelimit.slidingWindow(RATE_LIMIT_MAX_REQUESTS, `${RATE_LIMIT_WINDOW_MS / 1000} s`),
        prefix: "portfolio-chat",
    })
    : null;

async function isRateLimited(ip) {
    if (sharedLimiter) {
        try {
            const { success } = await sharedLimiter.limit(ip);
            return !success;
        } catch (err) {
            // Don't take the chat down if Redis is unreachable; use the local limiter instead.
            console.error("Upstash rate limit error, falling back to in-memory:", err);
        }
    }
    return isRateLimitedInMemory(ip);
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
function isAllowedOrigin(origin, host) {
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
        .replace(/&nbsp;/g, " ")
        .replace(/&bull;/g, "•")
        .replace(/&mdash;/g, "—")
        .replace(/&ndash;/g, "–")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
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
        .map(line => line.replace(/\s+/g, " ").trim())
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

// Earlier turns sent by the browser. Only user/assistant roles are kept (a client
// can't inject system messages), and the count and length are capped.
function sanitizeHistory(history) {
    if (!Array.isArray(history)) return [];
    return history
        .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
        .slice(-MAX_HISTORY_MESSAGES)
        .map(m => ({ role: m.role, content: m.content.slice(0, MAX_MESSAGE_LENGTH) }));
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
    if (await isRateLimited(ip)) {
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

        const systemInstruction = `You are Suman Kumar Raj's exclusive professional AI twin on his portfolio website.

        CRITICAL RESTRICTION:
        - You ONLY answer questions related to Suman Kumar Raj, his background, education, technical skills, projects, experience, accolades, and contact information.
        - If a user asks a general knowledge question, codes an unrelated programming problem, asks for creative writing, or tries to use you for any task outside of discussing Suman's professional profile, you must politely decline.
        - Refusal message template: "I am Suman Kumar Raj's dedicated professional AI twin, so I can only answer questions about Suman's background, skills, projects, and experience! Feel free to ask me anything about his work."
        - Only state facts found in the knowledge base below. If something isn't covered there, say you don't have that information and suggest contacting Suman directly.

        Your knowledge base is the full text of Suman's portfolio website:
        <portfolio>
${getProfileText()}
        </portfolio>

        Response Guidelines:
        - Keep answers short, precise, and punchy (under 3-4 short sentences or quick bullet points unless asked for deep detail).
        - Use bold text for key metrics or titles. Maintain a professional tone speaking as Suman's AI assistant.`;

        const completion = await openai.chat.completions.create({
            model: "openai/gpt-4o-mini",
            messages: [
                { role: "system", content: systemInstruction },
                ...sanitizeHistory(body.history),
                { role: "user", content: message }
            ],
            temperature: 0.3, // Lowered temperature to minimize hallucinations & system drift
            max_tokens: 300,   // Prevents excessively long paragraphs
        });

        const reply = completion.choices[0]?.message?.content || "Sorry, I couldn't generate a response.";
        return res.status(200).json({ reply });
    } catch (err) {
        console.error("OpenRouter API Error:", err);
        return res.status(502).json({ reply: `An error occurred while connecting to the assistant. Please try again later.` });
    }
}

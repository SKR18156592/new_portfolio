# Suman Kumar Raj — Portfolio

[![CI](https://github.com/SKR18156592/new_portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/SKR18156592/new_portfolio/actions/workflows/ci.yml) [![Health check](https://github.com/SKR18156592/new_portfolio/actions/workflows/health.yml/badge.svg)](https://github.com/SKR18156592/new_portfolio/actions/workflows/health.yml) [![AI twin evaluation](https://github.com/SKR18156592/new_portfolio/actions/workflows/eval.yml/badge.svg)](https://github.com/SKR18156592/new_portfolio/actions/workflows/eval.yml)

A single-page portfolio with an AI chat assistant ("Suman's AI Twin"), deployed on Vercel at
<https://sumankumarraj-portfolio.vercel.app/>.

## How it works

| Path | What it is |
|---|---|
| `index.html` | The whole site's content, plus the few custom styles (cards, buttons) that sit outside Tailwind. |
| `script.js` | All client-side JavaScript. Buttons declare their action with `data-action`, `data-copy` or `data-preset` attributes, handled by one click listener at the end of the file: **don't add inline `onclick` handlers or inline `<script>`s**, because the Content-Security-Policy blocks them. |
| `api/chat.js` | Vercel serverless function behind the chat widget. Calls `openai/gpt-4o-mini` through OpenRouter. |
| `styles.css` | Tailwind output built from `src/tailwind.css` and `tailwind.config.js`. **Committed**, so Vercel serves it as-is. |
| `icons.js` | The [Lucide](https://lucide.dev) icons the page uses (about 4 KB gzipped instead of the full ~104 KB library), built by `scripts/build-icons.mjs` from every `data-lucide="..."` in `index.html` and `script.js`. **Committed**, like `styles.css`. |
| `.githooks/pre-commit` | Rebuilds `styles.css` whenever `index.html`, `script.js` or the Tailwind config is committed, and `icons.js` whenever `index.html` or `script.js` is. A commit fails if an icon name isn't in Lucide. |
| `robots.txt`, `sitemap.xml` | Tell search engines what to index. Update `<lastmod>` in the sitemap after a big content change. |
| `404.html` | Page Vercel shows for any missing path. Self-contained (own styles, absolute URLs). |
| `favicon.ico`, `apple-touch-icon.png`, `images/icons/` | The yellow "SK" badge as tab, search-result and home-screen icons. |
| `vercel.json` | Bundles `index.html` into the chat function, and sets security headers. **The Content-Security-Policy lists every outside service the page uses** (GoatCounter, the GitHub API, Web3Forms; fonts are self-hosted in `fonts/`): add a new one there or the browser will block it. |
| `test/` | Tests for the chat API (Node's built-in test runner). |
| `.github/workflows/ci.yml` | On every push and pull request: the tests, a check that `styles.css` and `icons.js` match their sources, and Lighthouse (`lighthouserc.json`; fails if accessibility, SEO or best practices drop). |
| `.github/workflows/health.yml`, `scripts/health-check.mjs` | Daily at 09:00 IST: loads the live homepage, asks the AI twin a real question, and checks the rate limit went through Upstash Redis (the API reports it in an `X-RateLimit-Store` header). A failure emails the repo owner. Run it any time with `npm run health`. |
| `evals/ai-twin-cases.json`, `scripts/eval-ai-twin.mjs`, `.github/workflows/eval.yml` | Weekly evaluation of the AI twin: 25 questions covering facts, grounding (no invented answers), scope, prompt injection, forged history and follow-ups, graded with plain string rules. Fails if any security case fails or under 90% pass. Run with `npm run eval` (about 3 US cents), or `npm run eval -- <id>` for one case. |

**`index.html` is the single source of truth.** The chat API reads the visible text inside `<main>`
and uses it as the assistant's knowledge base, so editing the page updates what the assistant knows.
`vercel.json` bundles `index.html` into the function for this reason.

Other services used by the page: [Web3Forms](https://web3forms.com) for the contact form (its access
key is public by design), the GitHub API for the repository list (cached in `localStorage` for 30
minutes), Vercel Web Analytics for page views, and [GoatCounter](https://www.goatcounter.com) for
click events (résumé opens and downloads, contact clicks, project links, chat use). GoatCounter uses
no cookies and skips localhost; the event names are set in `eventForClick` and the `trackEvent` calls
in `script.js`. Questions to the AI twin are counted by topic only (`chat-topic/projects`, `chat-topic/contact`,
…; rules in `CHAT_TOPICS`), never their text.

### Chat API safeguards

- **Origin check:** only the site's own host and origins listed in `ALLOWED_ORIGINS` may call it. This only stops
  other websites calling it from a browser; scripts can send any `Origin`, so the rate limit (and a
  spending limit on the OpenRouter key) is what actually protects the bill.
- **Rate limit:** 10 requests per minute per IP, shared across instances via Upstash Redis, with an
  in-memory fallback.
- **Signed history:** each reply comes back with an HMAC signature. The browser sends earlier turns
  back for context, and turns without a valid signature are dropped, so a visitor can't forge what
  the assistant "said".
- **Caps:** messages are limited to 1,000 characters and history to the last 8 messages.
- **Streaming:** the widget sends `stream: true` and gets the reply as newline-delimited JSON
  (`{"delta"}` pieces, then `{"done", "sig"}` or `{"error"}`), so it appears as it's written. If the
  visitor leaves, the model request is aborted. Requests without `stream` get one JSON reply as before.

## Environment variables (Vercel)

| Variable | Required | Purpose |
|---|---|---|
| `OPENROUTER_API_KEY` | Yes | OpenRouter key for the model. `OPENAI_API_KEY` is accepted as a fallback. |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Recommended | Shared rate limiting. Vercel's Upstash integration names (`KV_REST_API_URL` / `KV_REST_API_TOKEN`) also work. |
| `ALLOWED_ORIGINS` | No | Extra allowed origins, comma-separated, e.g. `http://localhost:3000`. |
| `CHAT_HISTORY_SECRET` | No | Secret for signing chat history. Defaults to the OpenRouter key. |

## Development

```sh
npm install
npm run hooks:install   # once per clone: enables the pre-commit CSS and icon rebuilds
npm run build:icons     # after adding a new data-lucide icon, if you want to preview it before committing
npm run watch:css       # rebuild styles.css while editing index.html or script.js
npm test
```

To run the site and chat API locally, use `vercel dev` with the environment variables above,
for example in `.env.local`, which git ignores.

## License

The code is under the [MIT License](LICENSE). The photos, résumé and written content about me
are not: they stay all rights reserved (see [NOTICE](NOTICE)). The fonts keep their own SIL Open Font Licenses.

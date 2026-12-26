# Suman Kumar Raj — Portfolio

[![CI](https://github.com/SKR18156592/new_portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/SKR18156592/new_portfolio/actions/workflows/ci.yml) [![Health check](https://github.com/SKR18156592/new_portfolio/actions/workflows/health.yml/badge.svg)](https://github.com/SKR18156592/new_portfolio/actions/workflows/health.yml) [![AI twin evaluation](https://github.com/SKR18156592/new_portfolio/actions/workflows/eval.yml/badge.svg)](https://github.com/SKR18156592/new_portfolio/actions/workflows/eval.yml)

A one-page portfolio (plus case studies in `projects/` and short engineering notes in `notes/`) with an AI chat assistant ("Suman's AI Twin"), deployed on Vercel at
<https://sumankumarraj-portfolio.vercel.app/>.

## How it works

| Path | What it is |
|---|---|
| `index.html` | The whole site's content, plus the few custom styles (cards, buttons) that sit outside Tailwind. |
| `script.js` | All client-side JavaScript. Buttons declare their action with `data-action`, `data-copy` or `data-preset` attributes, handled by one click listener at the end of the file: **don't add inline `onclick` handlers or inline `<script>`s**, because the Content-Security-Policy blocks them. |
| `api/chat.js` | Vercel serverless function behind the chat widget. Calls `openai/gpt-6-luna` through OpenRouter. |
| `styles.css` | Tailwind output built from `src/tailwind.css` and `tailwind.config.js`. **Committed**, so Vercel serves it as-is. |
| `theme.css` | Hand-written styles for the homepage only, loaded after `styles.css` so they win over Tailwind: fonts, section colours, project results and phone layouts. Increase the `?v=` number on its link in `index.html` after changing it. |
| `icons.js` | The [Lucide](https://lucide.dev) icons the page uses (about 4 KB gzipped instead of the full ~104 KB library), built by `scripts/build-icons.mjs` from every `data-lucide="..."` in `index.html` and `script.js`. **Committed**, like `styles.css`. |
| `.githooks/pre-commit` | Rebuilds `styles.css` whenever `index.html`, `script.js`, a page in `notes/` or `projects/`, or the Tailwind config is committed, and `icons.js` whenever `index.html` or `script.js` is. A commit fails if an icon name isn't in Lucide. |
| `robots.txt`, `sitemap.xml` | Tell search engines what to index. Update `<lastmod>` in the sitemap after a big content change. |
| `404.html` | Page Vercel shows for any missing path. Self-contained (own styles, absolute URLs). |
| `notes/` | Short engineering write-ups: `index.html` lists them, `testing-my-ai-twin.html`, `signed-chat-history.html`, `page-as-knowledge-base.html`. They use `styles.css`, so `tailwind.config.js` scans `notes/*.html`; add new ones to `sitemap.xml`. Not part of the AI twin's knowledge base. |
| `projects/` | Case studies of all seven projects (`ai-twin.html`, `multi-agent-research-assistant.html`, `codebeat.html`, `irontrack.html`, `fingerprint-liveness.html`, `lendingclub.html`, `mytaskmanager.html`; the AI twin's is [live here](https://sumankumarraj-portfolio.vercel.app/projects/ai-twin.html)), each with the same 11 sections from problem to next steps. Built like the notes: they use `styles.css` (so `tailwind.config.js` scans `projects/*.html`) and are listed in `sitemap.xml`. |
| `images/og/` | Link-preview images (1200×630) for each case study and note, set in each page's `og:image` and `twitter:image`. The homepage uses `images/og-card.jpg`. |
| `favicon.ico`, `apple-touch-icon.png`, `images/icons/`, `site.webmanifest` | The yellow "SK" badge as tab, search-result and home-screen icons; the manifest gives Android's "Add to Home Screen" the name and the 192/512px icons. |
| `vercel.json` | Bundles `index.html` and `projects/` into the chat function, sets security headers, and caches fonts for a year and images for a day (file names aren't versioned, so replaced images show up by the next day). **The Content-Security-Policy lists every outside service the page uses** (GoatCounter, the GitHub API, Web3Forms; fonts are self-hosted in `fonts/`): add a new one there or the browser will block it. |
| `test/` | Tests (Node's built-in test runner): the chat API in `chat.test.js`, and structural checks in `page.test.js` (unique ids; in-page, aria and local-page links resolve; no inline scripts or handlers; images have alt text and sizes; new-tab links use `rel=noopener`; the quoted number of evaluation questions matches `evals/`), and the same checks for every page in `projects/` and `notes/` in `subpages.test.js`, plus that each one is in the sitemap and its preview image exists. |
| `.github/workflows/ci.yml` | On every push to main and every pull request: the tests, a check that `styles.css` and `icons.js` match their sources, and Lighthouse on the homepage and the first note (`lighthouserc.json`; fails if accessibility, SEO or best practices drop). |
| `.github/workflows/health.yml`, `scripts/health-check.mjs` | Daily at 09:00 IST: loads the live homepage and engineering note, asks the AI twin a real question, and checks the rate limit went through Upstash Redis (the API reports it in an `X-RateLimit-Store` header). A failure emails the repo owner. Run it any time with `npm run health`. |
| `evals/ai-twin-cases.json`, `scripts/eval-ai-twin.mjs`, `.github/workflows/eval.yml` | Weekly evaluation of the AI twin: 33 questions covering facts, everyday chat, recruiter questions, grounding (no invented answers), scope, prompt injection, forged history and follow-ups, graded with plain string rules. Fails if any security case fails or under 90% pass. Run with `npm run eval` (about 3 US cents), or `npm run eval -- <id>` for one case. |

**`index.html` is the single source of truth.** The chat API reads the visible text inside `<main>`
and uses it as the assistant's knowledge base, so editing the page updates what the assistant knows.
When a question is about a project, that page from `projects/` is added too (`CASE_STUDIES` in
`api/chat.js` maps each one to the words that select it; a test fails if a new page is missing).
`vercel.json` bundles both into the function for this reason.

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
- **Caps:** questions are limited to 1,000 characters, and history to the last 20 messages.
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

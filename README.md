# Northstar

Autonomous digital-presence audits and instant replacement websites for Vermont small businesses.

Northstar measures how a business shows up online, benchmarks the places down the road, and writes a three-page replacement site. Every run is saved, so the owner can leave and come back to the evidence, the plan, and the build.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
```

The app is built on Next.js + OpenNext for Cloudflare Workers. In development, `next.config.mjs` initializes the Cloudflare dev context so the D1 binding from `wrangler.jsonc` works without a separate Wrangler process. Local data lives under `.wrangler/state`.

## The flow

1. **Landing page** (`/`) — one call to action: **Improve my business today**. It opens the dashboard with a first-visit welcome state.
2. **Dashboard** (`/dashboard`) — saved audits with status, score, town and date. A first-arrival dialog points at a new audit. Returning visitors see their list.
3. **New audit** (`/audits/new`) — a four-step onboarding flow:
   - **The business** — name, town, optional website, vertical playbook, Vermont season. If the website is blank, Northstar treats the business as having no current site and never searches for one.
   - **Photos** — up to four owner photos, resized in the browser before upload, each with an alt description.
   - **Intelligence** — provider, key, model, optional research keys, and a connection test.
   - **Review** — what will run, a rough token/time estimate, and **Run Audit**.
4. **Saved audit** (`/audits/:id`) — the run streams into a read-only workspace: score grid, measured evidence, executive brief, competitor matrix, generated site, and quality report. The owner can download the pages or a ZIP, or start another audit.

A saved audit also exposes **Retry synthesis** and **Retry website** when a run fails late. Both phases resume from the research checkpoint already in D1 instead of paying for the whole audit again.

## What a run produces

**Real measurements, not guesses.** The audit fetches the homepage and records the final URL, status code, HTTPS, response headers, DNS A/MX records, sampled internal links, and on-page checks (title, description, viewport, H1s, image alt text, structured data, social image, canonical, form actions). Google PageSpeed Insights adds mobile Lighthouse scores for performance, accessibility, SEO and best practices, plus LCP, CLS, TBT, FCP, Speed Index, page weight, and a field-data LCP when available. Set `PAGESPEED_API_KEY` so Google does not return 429 from the Worker's shared anonymous quota. If PageSpeed is unavailable anyway, the run still measures the homepage itself: response time, HTML bytes, compression, cache headers, render-blocking scripts, stylesheets and image count, plus the transfer size of up to five sampled assets. Those produce a clearly labelled **keyless load estimate** out of 100 instead of a fake Lighthouse score, so every audit keeps a performance signal without any API. The audit also extracts the business's own logo (JSON-LD, header lockup, touch icon or favicon) and feeds it to the site builder so the replacement carries the real mark. Alongside it, the homepage is read for its visual language: the hex colors it actually uses (theme color, CSS variables, body and button rules, with the two largest stylesheets fetched for tokens), its typefaces from Google Fonts links and `font-family` rules, and whether its corners, buttons and headings are square or round, solid or outlined, caps or sentence case. The builder receives those as **loose cues**, not a template: take at most the accent color and the type mood, rebuild the layout fresh, drop anything that fails contrast. The fallback template reuses the site's own ink, paper and accent when the pair passes contrast, and a design check flags generated-page tells such as violet SaaS gradients, glass blur and emoji headings. Every number is shown in the workspace with its source.

**A full review sweep.** Reputation research checks a fixed platform matrix rather than leaving coverage to the model: Google Business Profile and Google reviews, Facebook, Instagram, Tripadvisor, Yelp, Better Business Bureau, Nextdoor, Yellow Pages, Birdeye, Chamber of Commerce, Foursquare, Trustpilot, Manta and MapQuest, plus vertical sites such as OpenTable, Resy, Untappd, Airbnb, Vrbo, Booking.com, Expedia, Angi, HomeAdvisor, Houzz, Thumbtack, Porch, Healthgrades, Zocdoc, Psychology Today, Avvo, RateMDs and LocalHarvest. Each query is logged, results and exact snippets feed synthesis, and up to two profile pages are extracted for exact review text. A platform marked “none” means it was checked with no public result; it is never treated as proof that no reviews exist.

**Vermont playbooks.** Seven verticals — restaurant/café, inn/lodging, retail, trades, professional services, food producer, and general local business — each carry audit focus areas, site sections, two second-level pages, and photo guidance. Six seasons — year-round, foliage, ski, summer, spring/mud, and holiday — change what the run looks for and what the replacement site foregrounds. Playbook intent is passed into both synthesis and site generation.

**Owner photos.** Photos are compressed in the browser (roughly 140 KB full, 22 KB thumbnail), stored in D1, listed in the audit workspace, and passed to the site prompt as `{{PHOTO_n}}` placeholders. The generated pages embed them as data URLs, so a downloaded page is self-contained.

**A three-page site.** The replacement build is a homepage plus the two pages the playbook names (menu and visit, rooms and stay, services and service area, and so on). The preview has page tabs, a desktop/mobile width switch, source view, sandboxed iframe, copy, single-page download, and a store-only ZIP for the whole site. Page links inside the iframe navigate the workspace tabs, and the map view renders the location if one was verified.

**Quality guardrails.** Every generated page is scanned deterministically: doctype and closing tag, `lang`, mobile viewport, title, exactly one H1, image alt text and layout stability, accessible link and button names, form labels, external-link `noopener`, dead `href="#"` links, reduced-motion fallback, meta description, canonical, and text contrast when ink/paper CSS variables exist. Safe fixes are applied automatically — adding a missing language or viewport, lazy-loading images below the first, and adding `rel="noopener noreferrer"`. The workspace shows passes, warnings, failures, and the fixes that were applied per page.

**Factual claim ledger.** After the site is built, every page is re-read in code for phone numbers, email addresses, street addresses, opening hours, quoted reviews, and the service or offering names under a services, menu, products, rooms or practice-area heading. Each claim is matched against the old site text, the public evidence saved for the run, and the owner's input. The workspace lists anything that could not be found as unverified before publishing. A missing match means the fact was not in this run's evidence, not that it is false.

## Bring your own key

Northstar does not ship a provider key and never stores one server-side. Open **Intelligence settings** (the provider chip in the header, or during onboarding) and choose one of five providers:

| Provider | Default model | Key format |
| --- | --- | --- |
| Groq | `llama-3.3-70b-versatile` | `gsk_…` |
| OpenAI | `gpt-4o-mini` | `sk-…` / `sk-proj-…` |
| Anthropic | `claude-sonnet-4-5` | `sk-ant-…` |
| OpenRouter | `openai/gpt-4o-mini` | `sk-or-…` |
| Google AI Studio | `gemini-2.5-flash` | `AIza…` |

Paste a key and the app auto-detects the matching provider; you can also switch providers manually and override the model with any model ID your account can access. **Test connection** makes one minimal call to verify the key, endpoint, and model before a full run.

- Keys live in React state and the tab's `sessionStorage` only. They are sent in the request body for each run and discarded when it ends.
- A **Forget keys** action clears the tab and storage immediately.
- **Research keys are optional and separate.** Tavily is preferred for open-web research (reviews, social mentions, competitors). Firecrawl reads the business site, maps its key subpages, and covers search when Tavily is absent. Jina Reader is the extraction fallback. All three can also be supplied as server env fallbacks, and any visitor key overrides the server one.
- `.env.example` contains only those optional research fallbacks. There is no AI key in it.

## Agent phases and resilience

The run route streams newline-delimited JSON (`step`, `log`, `partial`, `result`, `error`, plus `ping` heartbeats) and has three phases:

- **`full`** — locate and read the site, collect measurements, research reputation and competitors, synthesize the audit, then generate the site.
- **`synthesis`** — reuse the saved research checkpoint and regenerate scores, brief, and site.
- **`site`** — reuse the saved audit and regenerate only the pages.

Each phase saves to D1: research after the research pass, the partial audit after synthesis, pages after site generation. Audit status moves through `queued`, `running`, `complete`, and `error`, with the failure message stored on the row. Page rows are replaced as a set, so a retry never leaves a stale page beside a new one.

The workspace estimates the run before it starts (roughly 38–64k tokens, 2–4 minutes, three pages, plus the photo count). A run is bounded by a 125-second research budget, per-phase tool caps, and a 300-second route `maxDuration`.

## Research routing

- **Firecrawl is site-specific.** It maps internal pages and scrapes the homepage plus up to three priority subpages: services/products, about/story, and contact/visit. It only runs when the owner supplied a website, and it also handles search when no Tavily key exists.
- **Tavily is open-web.** When both keys are present, it runs the review-platform and competitor queries; Firecrawl still handles the supplied-site extraction. If Tavily fails, Firecrawl search is the fallback.
- **Jina is extraction-only.** It is used when Firecrawl is absent or a Firecrawl scrape fails. Jina Reader works without a key at low volume.

Firecrawl details:

- Search: `POST https://api.firecrawl.dev/v2/search` with `sources: [{ type: "web" }]`; results come from `data.web`.
- Map: `POST https://api.firecrawl.dev/v2/map` with `limit: 30`, `sitemap: "include"`, `includeSubdomains: false`, and `ignoreQueryParameters: true`; same-host links come from `links`.
- Extract: `POST https://api.firecrawl.dev/v2/scrape` with `formats: ["markdown"]` and `onlyMainContent: true`; text comes from `data.markdown`.

### Failure paths

- If a provider/model cannot tool-call, the agent runs a deterministic research pass with direct search/scrape calls instead of looping.
- A supplied website is scraped directly. With no website, the audit never searches for, finds, or audits one: it treats the business as having no current site and relies on public profiles, reviews and the owner's input.
- Without a search key, a supplied website can still produce an audit, but profiles, reviews and competitors are skipped. With no website, onboarding requires a Firecrawl or Tavily key so there is still a public record to audit.
- Invalid JSON gets one repair attempt, then a deterministic synthesis fallback.
- Provider rate limits, 5xx responses, and transient network errors retry with backoff; unsupported sampling parameters are retried without them; fatal auth/quota errors stop cleanly and are saved on the audit.
- Site generation retries once, then falls back to a verified static page when a model returns unusable HTML.
- A retry of one phase reuses the stored checkpoint instead of repeating research. A missing checkpoint returns an actionable 409.
- Aborts, resets, and overlapping runs are isolated so an old request cannot overwrite a newer workspace.

## Evidence and generated sites

Both writing prompts are constrained to the public record and the business's existing site:

- **No fabrication.** Never invent reviews, testimonials, star ratings, customer names, staff names, hours, addresses, phone numbers, service areas, awards, or years in business. If a fact was not found, leave it out.
- **Draw from the old site.** Reuse verified services, differentiators, town, contact details, and brand voice. Improve structure and clarity instead of replacing the business with generic copy.
- **Review placement.** Only quote a review when its exact text and source URL were captured. Attribute it, link the source, and place it beside the claim it supports. Google, Tripadvisor, and social profiles are cited as sources; directory aggregates are not.
- **Report shape.** A direct 220–300 word read in four paragraphs (verdict, evidence, 30/60/90 sequence, limits), 4–6 quick wins with effort and impact, and a competitor matrix only where the evidence supports it.
- **Copy rules.** The prompts ban negative parallelism, stock AI vocabulary (delve, tapestry, testament, pivotal, foster, leverage, navigate, quietly), rule-of-three padding, trailing `-ing` clauses, filler transitions, and inflated verbs such as "serves as" or "boasts". Sentences are allowed to vary in length.

## Safety and privacy

The system and phase prompts restrict research to public business information: marketing, storefront details, published services, public reviews, and public posts. Private personal data, financials, tax records, customer records, and authenticated pages are out of scope. The agent's only tools are search and page extraction; tool output is treated as untrusted data. Generated HTML renders in an iframe with `sandbox="allow-scripts"`, and `lib/site-html.ts` rewrites page links so navigation stays inside the preview. Owner photos are stored only in the project's D1 database and embedded in the generated pages for that audit.

## Data model

D1 tables are created lazily on first use (`CREATE TABLE IF NOT EXISTS`):

- **`audits`** — id, timestamps, status, business name, town, website, vertical, season, provider, model, overall score, the serialized input, the latest result, the research checkpoint, and the last error.
- **`audit_photos`** — up to four photos per audit, with alt text, MIME type, full base64 payload, and a thumbnail.
- **`audit_pages`** — the generated HTML pages for an audit, keyed by `(audit_id, filename)`, so the workspace can load a multi-page build without bloating the audit row.

There are no accounts. Saved audits are global to the deployment and contain only business information and the owner-supplied photos. An audit can be deleted from the dashboard or its workspace; deletion also removes its generated pages and photos. A running audit must finish or stop before it can be deleted.

## Architecture

```
app/
  page.tsx                    landing page with the primary CTA
  dashboard/page.tsx          saved audit list and welcome state
  audits/new/page.tsx         four-step audit onboarding
  audits/[id]/page.tsx        saved, read-only audit workspace
  api/audits/route.ts         list + create audits (with validated photos)
  api/audits/[id]/route.ts    read or delete one saved audit (meta, result, pages, photos)
  api/audit/route.ts          NDJSON run/retry endpoint, phases, D1 persistence
  api/provider/route.ts       one-call provider connection test
components/
  dashboard-home.tsx          saved audits, delete confirmation, first-arrival dialog, settings
  audit-wizard.tsx            onboarding steps, validation, Run Audit
  intelligence-fields.tsx     provider, key, model, connection test, research keys
  photo-uploader.tsx          browser-side resize, alt hints, thumbnails
  audit-workspace.tsx         streaming run, retries, scorecards, brief, site, quality
  site-preview.tsx            page tabs, iframe, source, downloads, ZIP, map
  measurements-panel.tsx      measured evidence grouped by source
  quality-panel.tsx           per-page guardrail results and auto-fixes
  confirm-dialog.tsx          shared destructive-action confirmation
  audit-panel.tsx             brief and competitor panels, exports
  scorecards.tsx              four-axis diagnostic grid
  agent-tracker.tsx           stepper and trace console
  settings-sheet.tsx          provider dropdown, key format, model, research keys
  app-top-bar.tsx             wordmark, provider chip, navigation, overflow menu
  ambient.tsx / pixel-grid.tsx  background atmosphere
  ui.tsx / toast.tsx / command-palette.tsx  shared controls and overlays
lib/
  audit-store.ts              D1 schema, CRUD, checkpoints, page rows
  agent.ts                    phased orchestration, prompts, playbooks, fallbacks
  measure.ts                  PageSpeed, keyless load profile, headers, DNS, links
  guardrails.ts               deterministic checks, safe HTML fixes, claim ledger
  playbooks.ts                seven verticals and six Vermont seasons
  reviews.ts                  review-platform matrix and profile-page selection
  estimate.ts                 pre-run token/time/page estimate
  zip.ts                      store-only ZIP writer for multi-page downloads
  stream.ts                   NDJSON framing for the run route
  site-html.ts                iframe link hardening, page install, map rendering
  providers.ts                five-provider registry and key detection
  byok.ts                     client config + sessionStorage lifecycle
  llm.ts                      Anthropic native / OpenAI-compatible adapters, retries
  tools.ts                    Firecrawl map/search/scrape, Tavily, Jina Reader
  browser.ts                  copy, download, ZIP, safe new-tab preview
  types.ts                    audit schema, measurements, quality, stream protocol
wrangler.jsonc                Worker config with the DB D1 binding
next.config.mjs               OpenNext build + Cloudflare dev bindings
```

## Deploy

```bash
npm run build
npm run deploy
```

The Worker needs a D1 database bound as **`DB`**. `wrangler.jsonc` pins the existing `northstar` database by name and `database_id`; update both if you deploy this under another Cloudflare account. Research API keys can be set as Worker secrets (`FIRECRAWL_API_KEY`, `TAVILY_API_KEY`, `JINA_API_KEY`) as shared fallbacks. Google PageSpeed also needs a server key to avoid its shared anonymous 429 quota: enable the PageSpeed Insights API in Google Cloud, create an API key, and set it as the Worker secret `PAGESPEED_API_KEY`. Without a key (or when Google still rate-limits the Worker), Northstar falls back to its own keyless load profile, which needs no third-party service. Self-hosted Lighthouse is the main API-free alternative, but it needs Node and a headless Chrome, which a Cloudflare Worker cannot run. AI provider keys are never environment variables — they stay in the visitor's browser.

## Design system

Deep zinc canvas (`#09090B`) with a 16px radial dot grid and one contained ember glow behind the hero. Panels are solid `#111113`; inputs and secondary controls are `#18181B`; borders are 1px white at 8–12%; the only accent is Firecrawl orange `#F97316`. Specular top edges come from a 1px inset highlight, not backdrop blur. Geist Sans carries headings and interface copy at tight tracking; Geist Mono is reserved for URLs, scores, and trace lines. No serif, no glass cards, no all-caps micro-label wallpaper.

# Northstar

Autonomous digital-presence audits and instant replacement websites for Vermont small businesses.

Northstar takes a business name, town, and optional website, researches the public web, benchmarks three local competitors, scores digital health, and writes a complete single-file replacement site. Every phase streams into a crisp workspace built for watching an agent work.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
```

No keys yet? Click **Load Vermont demo** to render a seeded audit, competitor matrix, and finished replacement site for a Montpelier hardware store without any API calls.

## Bring your own key

Northstar does not ship a provider key and never stores one server-side. Open **Intelligence settings** (the provider chip in the header, or `⌘K → Intelligence settings`) and choose one of five providers:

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

## The workspace

- **Command bar** — business, town, optional website; `⌘↵` runs, `⌘K` opens the command palette. A provider chip always shows which key and model will run.
- **Agent run** — a compact five-step progress stepper with live details, elapsed time, and a code-surface tool trace. Errors and degraded modes surface as explicit warnings.
- **Diagnostic** — a four-axis score grid with continuous meters, strengths, gaps, quick wins, and a competitor matrix.
- **Audit & brief** — the executive read, evidence links, and copy/download actions for the brief, competitors, or full JSON.
- **Replacement build** — sandboxed live preview and line-numbered source, desktop and 390px mobile widths, copy HTML, download `index.html`, and open in a new tab.
- **Everywhere** — toasts, portalled tooltips, three-dot menus, keyboard focus management, a settings sheet, and a command palette with disabled-state awareness.

## Agent orchestration and research

The route streams newline-delimited JSON (`meta`, `step`, `log`, `partial`, `result`, `error`, plus `ping` heartbeats).

1. **Locate and extract** — uses the supplied URL, or finds the official site with Firecrawl search (Tavily is the search fallback). Firecrawl then maps the site and reads the homepage plus up to three priority subpages: services/products, about/story, and contact/visit. Jina Reader is the extraction fallback when Firecrawl is unavailable.
2. **Reputation** — a model tool loop reads public social profiles and review pages. Tavily handles these open-web queries when supplied; Firecrawl search covers them otherwise. Directory snippets are not treated as first-hand review evidence.
3. **Competition** — a tool loop identifies and benchmarks three nearby businesses using the same open-web search and page extraction tools.
4. **Synthesis** — a strict-JSON call produces scores, strengths, gaps, quick wins, competitor rows, and a four-paragraph executive brief. The UI receives a `partial` so the brief lands before the site is done.
5. **Website** — a second call writes a self-contained HTML5 + Tailwind CDN + Lucide site, validated and repaired before it reaches the sandboxed iframe.

Research routing:

- **Firecrawl is site-specific.** It runs the official-site lookup, maps internal pages, and scrapes the homepage plus the three strongest matches. It also handles search when no Tavily key exists.
- **Tavily is open-web.** When both keys are present, it runs reputation and competitor queries; Firecrawl still handles site extraction. If Tavily fails, Firecrawl search is the fallback.
- **Jina is extraction-only.** It is used when Firecrawl is absent or a Firecrawl scrape fails.

Firecrawl details:

- Search: `POST https://api.firecrawl.dev/v2/search` with `sources: [{ type: "web" }]`; results come from `data.web`.
- Map: `POST https://api.firecrawl.dev/v2/map` with `limit: 30`, `sitemap: "include"`, `includeSubdomains: false`, and `ignoreQueryParameters: true`; same-host links come from `links`.
- Extract: `POST https://api.firecrawl.dev/v2/scrape` with `formats: ["markdown"]` and `onlyMainContent: true`; text comes from `data.markdown`.

### Evidence, reports, and generated sites

Both writing prompts are constrained to the public record and the business's existing site:

- **No fabrication.** Never invent reviews, testimonials, star ratings, customer names, staff names, hours, addresses, phone numbers, service areas, awards, or years in business. If a fact was not found, leave it out.
- **Draw from the old site.** Reuse verified services, differentiators, town, contact details, and brand voice. Improve structure and clarity instead of replacing the business with generic copy.
- **Review placement.** Only quote a review when its exact text and source URL were captured. Attribute it, link the source, and place it beside the claim it supports. Google, Tripadvisor, and social profiles are cited as sources; directory aggregates are not.
- **Report shape.** A direct 220–300 word read in four paragraphs (verdict, evidence, 30/60/90 sequence, limits), 4–6 quick wins with effort and impact, and a competitor matrix only where the evidence supports it.
- **Copy rules.** The prompts ban negative parallelism, stock AI vocabulary (delve, tapestry, testament, pivotal, foster, leverage, navigate, quietly), rule-of-three padding, trailing `-ing` clauses, filler transitions, and inflated verbs such as "serves as" or "boasts". Sentences are allowed to vary in length.

### Failure paths

- If a provider/model cannot tool-call, the agent runs a deterministic research pass with direct search/scrape calls instead of looping.
- With a Firecrawl or Tavily key, a business name is enough to locate a site. Without either, a supplied website still produces a full audit; without a website, the run stops early with one actionable message.
- Invalid JSON gets one repair attempt, then a deterministic synthesis fallback.
- Provider rate limits, 5xx responses, and transient network errors retry with backoff; unsupported sampling parameters are retried without them; fatal auth/quota errors stop cleanly.
- Website generation falls back to a verified static site when a model returns unusable HTML.
- Aborts, resets, and overlapping runs are isolated so an old request cannot overwrite a newer workspace.
- A 125-second research budget and per-phase tool caps keep the run bounded; the route's `maxDuration` is 300 seconds.

## Safety and privacy

The system and phase prompts restrict research to public business information: marketing, storefront details, published services, public reviews, and public posts. Private personal data, financials, tax records, customer records, and authenticated pages are out of scope. The agent's only tools are search and page extraction; tool output is treated as untrusted data. Generated HTML renders in an iframe with `sandbox="allow-scripts"`.

## Architecture

```
app/
  page.tsx                 dashboard entry
  layout.tsx               Geist / Geist Mono, metadata
  globals.css              zinc-and-ember design system, solid surfaces, dot grid
  api/audit/route.ts       NDJSON streaming endpoint + BYOK validation/redaction
  api/provider/route.ts    one-call provider connection test
components/
  dashboard.tsx            state machine, streaming, demo choreography, page shell
  app-header.tsx           wordmark, command trigger, provider chip, overflow menu
  command-bar.tsx          request deck, examples, provider status
  agent-tracker.tsx        compact stepper + trace console
  scorecards.tsx           four-axis diagnostic grid
  audit-panel.tsx          brief / competitor panels, exports, warnings
  preview-panel.tsx        controlled preview/source, viewport widths, exports
  settings-sheet.tsx       provider dropdown, key format, model, research keys
  command-palette.tsx      filtered commands and keyboard handling
  ui.tsx                   buttons, fields, tooltips, menus, select, sheet, tabs
  toast.tsx                stacked notifications
lib/
  providers.ts             five-provider registry and key detection
  byok.ts                  client config + sessionStorage lifecycle
  llm.ts                   Anthropic native / OpenAI-compatible adapters, retries
  agent.ts                 phased orchestration, tool loops, prompts, fallbacks
  tools.ts                 Firecrawl map/search/scrape, Tavily, Jina Reader, URL and town helpers
  browser.ts               copy, download, safe new-tab preview
  types.ts                 audit schema and stream protocol
  demo.ts / demo-site.ts   seeded Vermont dataset and finished site
```

### Design system

Deep zinc canvas (`#09090B`) with a 16px radial dot grid and one contained ember glow behind the hero. Panels are solid `#111113`; inputs and secondary controls are `#18181B`; borders are 1px white at 8–12%; the only accent is Firecrawl orange `#F97316`. Specular top edges come from a 1px inset highlight, not backdrop blur. Geist Sans carries headings and interface copy at tight tracking; Geist Mono is reserved for URLs, scores, and trace lines. No serif, no glass cards, no all-caps micro-label wallpaper.

## Demo data

`lib/demo.ts` and `lib/demo-site.ts` contain an illustrative audit for **Maple Ridge Hardware** in Montpelier, Vermont, plus a finished homepage. Businesses, competitors, and reviews are fictional sample data.

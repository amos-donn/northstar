import type { AuditResult, LogEntry, StepStatus, StepId } from "./types";
import { DEMO_SITE_HTML } from "./demo-site";
import { hardenSiteLinks, installMap, renderGoogleMap } from "./site-html";

/**
 * Illustrative demo run. Maple Ridge Hardware, its competitors and its reviews
 * are fictional sample data used to show the full product without API keys.
 */

export const DEMO_INPUT = {
  businessName: "Maple Ridge Hardware",
  town: "Montpelier, VT",
  websiteUrl: "https://mapleridgehardware.com",
};

export const DEMO_AUDIT: AuditResult = {
  business: {
    name: "Maple Ridge Hardware",
    town: "Montpelier, VT",
    industry: "Independent hardware store",
    website: "https://mapleridgehardware.com",
    summary:
      "A third-generation, family-run hardware store on Main Street in Montpelier. Paint mixing, key cutting, screen and glass repair, propane, tool rental, and local delivery — backed by 68 years of contractor relationships.",
    brandVibe: "plain-spoken, generations-deep, practical warmth",
    address: "18 Main Street, Montpelier, VT 05602",
    hours: "Mon–Fri 7am–6pm · Sat 8am–5pm · Sun 9am–3pm",
  },
  scores: {
    overall: 47,
    seo: 28,
    sentiment: 76,
    competitive: 43,
  },
  quickWins: [
    {
      title: "Replace the desktop-only site with one fast mobile page",
      impact: "high",
      effort: "1 weekend",
      detail:
        "The current site still uses a fixed-width table layout with no viewport tag and a 6+ second load on 4G. One page with hours, services, directions, and click-to-call changes the first impression for every phone customer.",
    },
    {
      title: "Make hours and holiday closures identical everywhere",
      impact: "high",
      effort: "2 hours",
      detail:
        "Google shows Sunday hours, Facebook says closed Sunday, and the site lists neither. 'Are they open?' is the most repeated complaint in low-star reviews. Fix the source of truth, then update all three.",
    },
    {
      title: "Ship a 'What we stock' page with aisle numbers",
      impact: "high",
      effort: "Half a day",
      detail:
        "Paint matching, screen repair, and propane are invisible to search. Give each service, and the eight core aisles, its own heading and description so Montpelier searches can actually find the store.",
    },
    {
      title: "Turn the best 40 reviews into a proof strip",
      impact: "medium",
      effort: "1 hour",
      detail:
        "Sentiment is the store's strongest asset at 76/100, but none of that warmth reaches the website. Quote four public reviews with the exact text, a first name, and a link to the source. Do not add stars or a testimonial the store cannot verify.",
    },
    {
      title: "Post one 'counter note' a week with a photo",
      impact: "medium",
      effort: "20 min/week",
      detail:
        "One seasonal shelf or repair job per week on Instagram and Facebook, captioned in the store's voice. It feeds the existing word-of-mouth advantage and gives the new site fresh proof to link to.",
    },
  ],
  strengths: [
    "Deepest paint-matching and screen-repair capability in Washington County.",
    "Reviews repeatedly name staff and the 'found the part anyway' service.",
    "68 years of contractor trust and an existing delivery route.",
    "Walkable Main Street location two blocks from the State House.",
  ],
  gaps: [
    "Desktop-only website with no viewport tag and a 6+ second load.",
    "Contradictory hours across Google, Facebook, and the site; holiday closures missing.",
    "No service pages for paint, propane, keys, or screen repair — invisible in local search.",
    "Inventory is offline, so 'do you have…' phone calls dominate the counter.",
    "Low-star review about Sunday hours sits unanswered for eight months.",
  ],
  competitors: [
    {
      name: "Central Vermont Hardware Co.",
      website: "https://centralvthardware.com",
      positioning:
        "Big-box-adjacent selection with a contractor counter and early opening on Route 2.",
      strengths: ["Searchable inventory online", "Contractor desk and 6am hours"],
      weaknesses: ["Impersonal service in reviews", "Highway traffic and big parking lot"],
      edge:
        "Win on expertise and walkability: publish a same-day screen-repair promise and a 'we'll find the part' guarantee the box stores cannot match.",
    },
    {
      name: "Grange Supply & Paint",
      website: "https://grangesupplyvt.com",
      positioning:
        "Paint-first boutique with booked color consultations and a strong visual feed.",
      strengths: ["Instagram paint reels", "Booked color consults"],
      weaknesses: ["Thin general hardware selection", "Closed Sundays"],
      edge:
        "Own the weekend and the odd-job customer: open Sunday, and stock the small parts the paint crowd needs after the consult.",
    },
    {
      name: "The Tool Locker",
      website: "https://thetoolocker.com",
      positioning:
        "Tool rental with an online catalog and beginner-friendly Saturday workshops.",
      strengths: ["Rental catalog online", "Beginner DIY workshops"],
      weaknesses: ["No retail parts", "Limited delivery radius"],
      edge:
        "Bundle the whole job — 'rent the tool, buy the blade, get the how-to' — and turn rental customers into counter regulars.",
    },
  ],
  executiveBrief:
    "Maple Ridge has the service record. Paint matching, screen repair, propane, tool rental, and a contractor delivery route have kept the store open for decades. The website does not show any of it. At 28/100 it still uses a fixed-width table, has no viewport tag, and takes more than six seconds on 4G. A customer who searches for the store finds a welcome page and a phone number.\n\nThe hours conflict is the most expensive problem. Google lists Sunday hours, Facebook says closed, and the site lists neither. Low-star reviews mention driving over on a Sunday. Central Vermont Hardware publishes inventory, Grange Supply posts paint advice, and The Tool Locker runs beginner workshops. Each one gives a customer a reason to check online before making the trip.\n\nReputation is the asset. Reviews at 76/100 mention staff by name and describe finding a part that was not on the shelf. That material belongs on the homepage with exact quotes and source links, not a generic star count.\n\nThe first move is a one-page mobile site with hours, services, directions, and click-to-call. Then service pages for paint, propane, keys, and screen repair. If those ship, the digital score should reach the 70s without changing how the counter works.",
  websiteHtml: installMap(
    hardenSiteLinks(DEMO_SITE_HTML),
    renderGoogleMap({
      query: "18 Main Street, Montpelier, VT",
      label: "Maple Ridge Hardware",
    }),
  ),
  sources: [
    {
      title: "Maple Ridge Hardware",
      url: "https://mapleridgehardware.com",
    },
    {
      title: "Public reviews — Maple Ridge Hardware",
      url: "https://www.google.com/search?q=maple+ridge+hardware+montpelier+vt+reviews",
    },
    {
      title: "Hardware stores near Montpelier, VT",
      url: "https://www.yelp.com/search?find_desc=hardware&find_loc=Montpelier%2C+VT",
    },
  ],
  generatedAt: new Date("2026-11-28T14:12:00Z").toISOString(),
  mode: "demo",
  provider: "demo",
  model: "seeded sample",
};

export const DEMO_STEP_STATUS: Record<StepId, StepStatus> = {
  scrape: "done",
  social: "done",
  competitors: "done",
  synthesize: "done",
  website: "done",
};

export const DEMO_LOGS: Omit<LogEntry, "id">[] = [
  { time: "09:14:02", level: "ok", text: "Northstar agent online — demo mode, seeded Vermont data" },
  { time: "09:14:03", level: "tool", text: 'web_search("Maple Ridge Hardware Montpelier VT")' },
  { time: "09:14:04", level: "ok", text: "Homepage extracted — 1980s table layout, no viewport tag" },
  { time: "09:14:06", level: "tool", text: 'web_search("site:facebook.com Maple Ridge Hardware Montpelier")' },
  { time: "09:14:08", level: "info", text: "Reviews skew warm; named staff, 'found the part anyway'" },
  { time: "09:14:10", level: "tool", text: 'web_search("hardware stores near Montpelier VT competitors")' },
  { time: "09:14:12", level: "ok", text: "3 local competitors benchmarked" },
  { time: "09:14:14", level: "ok", text: "Digital health scored 47/100 — mobile and hours are the drag" },
  { time: "09:14:16", level: "ok", text: "Replacement website rendered in the preview (demo)" },
];

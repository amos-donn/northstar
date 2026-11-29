import type { BusinessSeason, BusinessVertical } from "./types";

export interface VerticalPlaybook {
  id: BusinessVertical;
  label: string;
  short: string;
  blurb: string;
  /** The one job the phone layout must get right for this trade. */
  mobileFocus: string;
  /** What the audit should look for beyond the generic checklist. */
  auditFocus: string[];
  /** Sections a replacement site should normally contain. */
  siteSections: string[];
  /** Page labels for the two generated subpages. */
  pages: [{ filename: string; label: string }, { filename: string; label: string }];
  pageGuidance: string;
  photoTip: string;
}

export interface SeasonPlaybook {
  id: BusinessSeason;
  label: string;
  blurb: string;
  prompt: string;
}

export const VERTICALS: VerticalPlaybook[] = [
  {
    id: "restaurant",
    label: "Restaurant or café",
    short: "Food & drink",
    blurb: "Menus, hours, reservations, and the reason to walk in tonight.",
    mobileFocus:
      "On a phone, today's hours, the menu and a tap-to-call or reservation action must be in the first screen. The menu must be readable without pinch-zoom or opening a PDF.",
    auditFocus: [
      "Menu is readable on a phone, with current prices and dietary notes",
      "Today's hours and holiday closures are easy to find",
      "Reservation or waitlist path is obvious, or the phone number is tappable",
      "Google Business Profile has current hours, menu link and recent photos",
      "Reviews mention specific dishes or service; the site never invents them",
    ],
    siteSections: [
      "Hero with the one thing the kitchen is known for",
      "Menu or daily specials, grouped plainly",
      "Hours, address, parking and a map",
      "Reservation or call action",
      "A short story about the room or the people, only if verified",
    ],
    pages: [
      { filename: "menu.html", label: "Menu" },
      { filename: "visit.html", label: "Visit" },
    ],
    pageGuidance:
      "The menu page must use verified dishes and prices only; if prices are unavailable, list dishes without inventing numbers. Group the menu into short sections with readable prices and dietary notes only when verified; never make a PDF the only menu. The visit page carries hours, address, parking and directions. On a phone, keep the menu, hours and reservation or call action within one tap of the top.",
    photoTip: "One wide shot of the room, one signature plate, one detail that feels like the place.",
  },
  {
    id: "lodging",
    label: "Inn or lodging",
    short: "Stay",
    blurb: "Rooms, booking, and the practical details that turn a browse into a stay.",
    mobileFocus:
      "On a phone, the direct booking or call action, check-in details and room types should be reachable in the first two screens. Room cards stack and never force a wide table.",
    auditFocus: [
      "Booking path and direct-booking phone number are visible",
      "Room types and rates are described without stale or invented prices",
      "Check-in, parking, accessibility and minimum-stay details are clear",
      "Seasonal availability matches the Vermont calendar",
      "Recent photos of rooms and common spaces are real and current",
    ],
    siteSections: [
      "Hero with the setting and the season",
      "Room types with honest descriptions",
      "Booking or direct-call action",
      "Practical stay details: check-in, parking, breakfast, accessibility",
      "Local area and directions",
    ],
    pages: [
      { filename: "rooms.html", label: "Rooms" },
      { filename: "stay.html", label: "Stay" },
    ],
    pageGuidance:
      "The rooms page describes room types without inventing rates. The stay page carries check-in, parking, accessibility, house rules and directions that appear in the evidence. On a phone, stack room cards and put the booking or call action before the room list.",
    photoTip: "A room made up for guests, the common room, and one view or exterior that sets the scene.",
  },
  {
    id: "retail",
    label: "Retail or shop",
    short: "Shop",
    blurb: "What is on the shelf, when the door is open, and why the trip is worth it.",
    mobileFocus:
      "On a phone, hours, address and the main category or in-store service must be one tap away. Do not hide visit details behind a desktop-only nav.",
    auditFocus: [
      "Core product categories and specialties are named",
      "Hours and holiday closures are consistent across the site and Google",
      "In-store services such as repairs, rentals or special orders are visible",
      "Product photos are real and current",
      "The site says plainly whether people can shop online or only in person",
    ],
    siteSections: [
      "Hero with the specialty or service people come for",
      "Core categories and services",
      "Hours, address and parking",
      "Story or owner expertise, only if verified",
      "Call or visit action",
    ],
    pages: [
      { filename: "shop.html", label: "Shop" },
      { filename: "visit.html", label: "Visit" },
    ],
    pageGuidance:
      "The shop page groups real categories and in-store services; never invent inventory, brands or prices. The visit page carries hours, address, parking and directions. On a phone, categories become a tap-friendly stacked list and the visit block stays near the top.",
    photoTip: "The storefront, the shelf people come for, and a person at work if they agree to be shown.",
  },
  {
    id: "trades",
    label: "Trades or home services",
    short: "Trades",
    blurb: "Service area, response time, and a phone number that works.",
    mobileFocus:
      "On a phone, a tap-to-call action and the service area must be visible immediately. The service list and town list stack into one column.",
    auditFocus: [
      "Services and service area are specific, not a generic list",
      "Phone number is tappable and answered during stated hours",
      "Licensing, insurance or estimates are explained honestly",
      "Emergency or after-hours availability is clear",
      "Reviews name the work and the crew, not just a star count",
    ],
    siteSections: [
      "Hero naming the work and the towns served",
      "Services with plain descriptions",
      "Service area and response expectations",
      "Proof from verified reviews",
      "Call or request-a-quote action",
    ],
    pages: [
      { filename: "services.html", label: "Services" },
      { filename: "service-area.html", label: "Service area" },
    ],
    pageGuidance:
      "The services page covers only the work the business says it does. The service-area page lists real towns or counties from the evidence; never invent coverage or response times. On a phone, put the call action and service area above the detailed service copy.",
    photoTip: "A finished job, the crew at work, and the truck or storefront if it is part of the identity.",
  },
  {
    id: "professional",
    label: "Professional services",
    short: "Professional",
    blurb: "Credibility, a clear process, and an easy first conversation.",
    mobileFocus:
      "On a phone, the first screen must name the problem, the practice area and a direct contact path. Contact options are tap targets, not a desktop-only form.",
    auditFocus: [
      "Who the firm serves and what a first engagement looks like",
      "Credentials and specialties are stated without inflated claims",
      "Contact path is clear, with response expectations",
      "Fees or consultation structure are explained if public",
      "The site avoids generic 'trusted advisor' copy",
    ],
    siteSections: [
      "Hero with the specific problem the firm solves",
      "Services or practice areas",
      "Process and what to expect",
      "Credentials and proof",
      "Contact or consultation action",
    ],
    pages: [
      { filename: "services.html", label: "Services" },
      { filename: "contact.html", label: "Contact" },
    ],
    pageGuidance:
      "The services page describes practice areas in plain language. The contact page carries only verified phone, email, address and hours; do not add a form that goes nowhere. On a phone, contact details and response expectations appear before any long biography.",
    photoTip: "A portrait only if supplied, the office or workspace, and a detail that signals the work.",
  },
  {
    id: "food",
    label: "Food producer",
    short: "Producer",
    blurb: "Products, shipping, wholesale, and where to find the goods.",
    mobileFocus:
      "On a phone, the product line and the where-to-buy or pickup path must be one tap away. Do not bury shipping or wholesale behind a desktop menu.",
    auditFocus: [
      "Product line and sizes are clear, with no invented prices",
      "Shipping, pickup and wholesale paths are separate and obvious",
      "Seasonal availability is stated honestly",
      "Farm or production story is specific and verifiable",
      "Where-to-buy information is current",
    ],
    siteSections: [
      "Hero with the product and the place",
      "Product line",
      "Where to buy, shipping or pickup",
      "Production story, only if verified",
      "Wholesale or contact action",
    ],
    pages: [
      { filename: "products.html", label: "Products" },
      { filename: "find-us.html", label: "Find us" },
    ],
    pageGuidance:
      "The products page lists only real products and sizes. The find-us page carries verified markets, stockists, pickup and shipping details; never invent a retailer. On a phone, product, pickup or shipping and where-to-buy form three stacked blocks with the nearest action first.",
    photoTip: "The product close up, the production space, and the landscape or market stall that locates it.",
  },
  {
    id: "other",
    label: "Another local business",
    short: "Local",
    blurb: "A clear, honest page for a business that does not fit a neat category.",
    mobileFocus:
      "On a phone, the first screen must say what the business does, where it is and how to contact it. All visit details stack cleanly.",
    auditFocus: [
      "What the business actually does is clear in the first screen",
      "Hours, location and contact path are current",
      "The site reflects the real scale and character of the business",
      "Local search listings agree with the site",
    ],
    siteSections: [
      "Hero with one concrete fact",
      "What the business does",
      "Hours, address and directions",
      "Proof, only if verified",
      "Call or visit action",
    ],
    pages: [
      { filename: "services.html", label: "Services" },
      { filename: "visit.html", label: "Visit" },
    ],
    pageGuidance:
      "Use only verified services and facts. The visit page carries hours, address and directions; do not invent a contact form or a booking system. On a phone, keep the primary action and visit details one tap from the top.",
    photoTip: "The place, the work, and one detail that could only belong to this business.",
  },
];

export const SEASONS: SeasonPlaybook[] = [
  {
    id: "year_round",
    label: "Year-round",
    blurb: "Steady local trade with no single peak.",
    prompt:
      "The business trades year-round. Keep hours and availability steady and do not invent seasonal closures.",
  },
  {
    id: "foliage",
    label: "Foliage season",
    blurb: "September and October bring the biggest crowds.",
    prompt:
      "Foliage season is the peak. Put current hours, reservation or timed-entry details, parking and crowd expectations where a visitor sees them early. Do not invent dates, rates or leaf-peeping claims.",
  },
  {
    id: "ski",
    label: "Ski season",
    blurb: "December through March, weather-dependent.",
    prompt:
      "Ski season is the peak. Surface snow-day hours, weather closures, gear or warming details, and the fastest way to confirm conditions. Do not invent snow totals or pass prices.",
  },
  {
    id: "summer",
    label: "Summer",
    blurb: "June through August, visitors and long weekends.",
    prompt:
      "Summer is the peak. Make outdoor seating, parking, family logistics and current summer hours easy to find. Do not invent events or attractions.",
  },
  {
    id: "spring",
    label: "Spring / mud season",
    blurb: "March through May, quiet and weather-shifting.",
    prompt:
      "Spring and mud season are quieter. Say plainly what is open, what is closed, and when the season starts. Do not invent reopening dates.",
  },
  {
    id: "holiday",
    label: "Holiday season",
    blurb: "November and December, gifts and gatherings.",
    prompt:
      "The holiday season is the peak. Put gift options, special hours, order cutoffs and pickup details early. Do not invent promotions or deadlines.",
  },
];

export function isVertical(value: unknown): value is BusinessVertical {
  return (
    typeof value === "string" &&
    VERTICALS.some((vertical) => vertical.id === value)
  );
}

export function isSeason(value: unknown): value is BusinessSeason {
  return (
    typeof value === "string" &&
    SEASONS.some((season) => season.id === value)
  );
}

export function getVertical(
  value: BusinessVertical | null | undefined,
): VerticalPlaybook {
  return VERTICALS.find((vertical) => vertical.id === value) ?? VERTICALS[6];
}

export function getSeason(
  value: BusinessSeason | null | undefined,
): SeasonPlaybook {
  return SEASONS.find((season) => season.id === value) ?? SEASONS[0];
}

export function playbookContext(
  vertical: BusinessVertical | null | undefined,
  season: BusinessSeason | null | undefined,
): string {
  const v = getVertical(vertical);
  const s = getSeason(season);
  return `Vertical playbook — ${v.label}
What this business needs beyond the generic checklist:
${v.auditFocus.map((item) => `- ${item}`).join("\n")}
Homepage shape: ${v.siteSections.join("; ")}.
Mobile priority: ${v.mobileFocus}
Second-level pages: ${v.pages.map((page) => `${page.filename} (${page.label})`).join(", ")}.
Page guidance: ${v.pageGuidance}

Season — ${s.label}
${s.prompt}`;
}

export function suggestVertical(text: string): BusinessVertical {
  const value = text.toLowerCase();
  if (/\b(restaurant|cafe|café|bakery|deli|pizzeria|brewery|bar|tavern|diner|coffee)\b/.test(value)) {
    return "restaurant";
  }
  if (/\b(inn|bed and breakfast|b&b|lodging|hotel|motel|cabin|cottage|rental)\b/.test(value)) {
    return "lodging";
  }
  if (/\b(farm|creamery|maple|cheese|orchard|producer|distillery|vineyard)\b/.test(value)) {
    return "food";
  }
  if (/\b(plumb|electric|hvac|roof|paint|contractor|carpent|landscap|excavat|mason|handyman|tree service)\b/.test(value)) {
    return "trades";
  }
  if (/\b(attorney|lawyer|accountant|bookkeep|insurance|financial|therapist|dentist|clinic|consult)\b/.test(value)) {
    return "professional";
  }
  if (/\b(shop|store|hardware|boutique|market|outfitter|gallery|florist|bookstore)\b/.test(value)) {
    return "retail";
  }
  return "other";
}

import type { SearchHit } from "./tools";
import type { BusinessVertical } from "./types";

export interface ReviewPlatform {
  id: string;
  label: string;
  query: (name: string, town: string) => string;
}

/** Search queries quote the name and town so a common word does not derail the result. */
function quote(value: string): string {
  return `"${value.replace(/"/g, "")}"`;
}

function siteQuery(domain: string, name: string, town: string): string {
  return `site:${domain} ${quote(name)} ${quote(town)}`;
}

const CORE: ReviewPlatform[] = [
  {
    id: "google",
    label: "Google Business Profile & Google reviews",
    query: (name, town) =>
      `${quote(name)} ${quote(town)} Google Business Profile reviews`,
  },
  {
    id: "google-maps",
    label: "Google Maps business profile",
    query: (name, town) => `site:google.com/maps ${quote(name)} ${quote(town)}`,
  },
  {
    id: "facebook",
    label: "Facebook",
    query: (name, town) => siteQuery("facebook.com", name, town),
  },
  {
    id: "instagram",
    label: "Instagram",
    query: (name, town) => siteQuery("instagram.com", name, town),
  },
  {
    id: "tripadvisor",
    label: "Tripadvisor",
    query: (name, town) => siteQuery("tripadvisor.com", name, town),
  },
  {
    id: "yelp",
    label: "Yelp",
    query: (name, town) => siteQuery("yelp.com", name, town),
  },
  {
    id: "bbb",
    label: "Better Business Bureau",
    query: (name, town) => siteQuery("bbb.org", name, town),
  },
  {
    id: "nextdoor",
    label: "Nextdoor",
    query: (name, town) => siteQuery("nextdoor.com", name, town),
  },
  {
    id: "yellowpages",
    label: "Yellow Pages",
    query: (name, town) => siteQuery("yellowpages.com", name, town),
  },
  {
    id: "birdeye",
    label: "Birdeye",
    query: (name, town) => siteQuery("birdeye.com", name, town),
  },
  {
    id: "chamber",
    label: "Chamber of Commerce",
    query: (name, town) => siteQuery("chamberofcommerce.com", name, town),
  },
  {
    id: "foursquare",
    label: "Foursquare",
    query: (name, town) => siteQuery("foursquare.com", name, town),
  },
  {
    id: "trustpilot",
    label: "Trustpilot",
    query: (name, town) => siteQuery("trustpilot.com", name, town),
  },
  {
    id: "manta",
    label: "Manta",
    query: (name, town) => siteQuery("manta.com", name, town),
  },
  {
    id: "mapquest",
    label: "MapQuest",
    query: (name, town) => siteQuery("mapquest.com", name, town),
  },
];

const VERTICAL_PLATFORMS: Partial<Record<BusinessVertical, ReviewPlatform[]>> = {
  restaurant: [
    {
      id: "opentable",
      label: "OpenTable",
      query: (name, town) => siteQuery("opentable.com", name, town),
    },
    {
      id: "resy",
      label: "Resy",
      query: (name, town) => siteQuery("resy.com", name, town),
    },
    {
      id: "untappd",
      label: "Untappd",
      query: (name, town) => siteQuery("untappd.com", name, town),
    },
  ],
  lodging: [
    {
      id: "airbnb",
      label: "Airbnb",
      query: (name, town) => siteQuery("airbnb.com", name, town),
    },
    {
      id: "vrbo",
      label: "Vrbo",
      query: (name, town) => siteQuery("vrbo.com", name, town),
    },
    {
      id: "booking",
      label: "Booking.com",
      query: (name, town) => siteQuery("booking.com", name, town),
    },
    {
      id: "expedia",
      label: "Expedia",
      query: (name, town) => siteQuery("expedia.com", name, town),
    },
  ],
  trades: [
    {
      id: "angi",
      label: "Angi",
      query: (name, town) => siteQuery("angi.com", name, town),
    },
    {
      id: "homeadvisor",
      label: "HomeAdvisor",
      query: (name, town) => siteQuery("homeadvisor.com", name, town),
    },
    {
      id: "houzz",
      label: "Houzz",
      query: (name, town) => siteQuery("houzz.com", name, town),
    },
    {
      id: "thumbtack",
      label: "Thumbtack",
      query: (name, town) => siteQuery("thumbtack.com", name, town),
    },
    {
      id: "porch",
      label: "Porch",
      query: (name, town) => siteQuery("porch.com", name, town),
    },
  ],
  professional: [
    {
      id: "healthgrades",
      label: "Healthgrades",
      query: (name, town) => siteQuery("healthgrades.com", name, town),
    },
    {
      id: "zocdoc",
      label: "Zocdoc",
      query: (name, town) => siteQuery("zocdoc.com", name, town),
    },
    {
      id: "psychologytoday",
      label: "Psychology Today",
      query: (name, town) => siteQuery("psychologytoday.com", name, town),
    },
    {
      id: "avvo",
      label: "Avvo",
      query: (name, town) => siteQuery("avvo.com", name, town),
    },
    {
      id: "ratemds",
      label: "RateMDs",
      query: (name, town) => siteQuery("ratemds.com", name, town),
    },
  ],
  food: [
    {
      id: "localharvest",
      label: "LocalHarvest",
      query: (name, town) => siteQuery("localharvest.org", name, town),
    },
    {
      id: "untappd",
      label: "Untappd",
      query: (name, town) => siteQuery("untappd.com", name, town),
    },
  ],
};

/** Every business gets the core platforms; the vertical adds its own review sites. */
export function reviewPlatformsFor(
  vertical: BusinessVertical,
): ReviewPlatform[] {
  return [...CORE, ...(VERTICAL_PLATFORMS[vertical] ?? [])];
}

export const REVIEW_HOSTS =
  /(^|\.)(google\.[a-z.]+|goo\.gl|facebook\.com|instagram\.com|tripadvisor\.[a-z.]+|yelp\.[a-z.]+|bbb\.org|nextdoor\.com|yellowpages\.com|birdeye\.com|chamberofcommerce\.com|foursquare\.com|trustpilot\.com|manta\.com|mapquest\.com|opentable\.com|resy\.com|untappd\.com|airbnb\.[a-z.]+|vrbo\.com|booking\.com|expedia\.com|angi\.com|homeadvisor\.com|houzz\.com|thumbtack\.com|porch\.com|healthgrades\.com|zocdoc\.com|psychologytoday\.com|avvo\.com|ratemds\.com|localharvest\.org)$/i;

const PROFILE_PRIORITY = [
  /tripadvisor/i,
  /yelp/i,
  /facebook/i,
  /opentable/i,
  /resy/i,
  /airbnb/i,
  /vrbo/i,
  /booking/i,
  /expedia/i,
  /healthgrades/i,
  /zocdoc/i,
  /psychologytoday/i,
  /avvo/i,
  /ratemds/i,
  /angi/i,
  /homeadvisor/i,
  /houzz/i,
  /thumbtack/i,
  /porch/i,
  /bbb/i,
  /trustpilot/i,
  /foursquare/i,
  /birdeye/i,
  /chamberofcommerce/i,
  /yellowpages/i,
  /manta/i,
  /mapquest/i,
  /google\.[a-z.]+\/maps/i,
  /instagram/i,
  /untappd/i,
  /localharvest/i,
];

function profileScore(url: string): number {
  const index = PROFILE_PRIORITY.findIndex((pattern) => pattern.test(url));
  return index === -1 ? PROFILE_PRIORITY.length : index;
}

/**
 * Pick the two review/profile pages most likely to contain readable review text.
 * Search result pages, redirects and asset URLs are skipped.
 */
export function reviewProfileTargets(hits: SearchHit[], limit = 2): SearchHit[] {
  const seen = new Set<string>();
  const candidates: { hit: SearchHit; score: number }[] = [];

  for (const hit of hits) {
    if (seen.has(hit.url)) continue;
    let url: URL;
    try {
      url = new URL(hit.url);
    } catch {
      continue;
    }
    if (!REVIEW_HOSTS.test(url.hostname)) continue;
    if (/\/(search|aclk|url|login|signin)\b/i.test(url.pathname)) continue;
    if (/\.(?:pdf|jpe?g|png|gif|webp|svg|zip|mp4)$/i.test(url.pathname)) continue;
    seen.add(hit.url);
    candidates.push({ hit, score: profileScore(hit.url) });
  }

  return candidates
    .sort((a, b) => a.score - b.score)
    .slice(0, limit)
    .map((candidate) => candidate.hit);
}

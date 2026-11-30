export type StepId =
  | "scrape"
  | "social"
  | "competitors"
  | "synthesize"
  | "website";

export type StepStatus = "pending" | "active" | "done" | "error";
export type LogLevel = "info" | "tool" | "ok" | "warn" | "error";
export type Impact = "high" | "medium" | "low";

export type BusinessVertical =
  | "restaurant"
  | "lodging"
  | "retail"
  | "trades"
  | "professional"
  | "food"
  | "other";

export type BusinessSeason =
  | "year_round"
  | "foliage"
  | "ski"
  | "summer"
  | "spring"
  | "holiday";

export type RunPhase = "full" | "synthesis" | "site";
export type AuditStatus = "queued" | "running" | "complete" | "error";

export interface AuditInput {
  businessName: string;
  town: string;
  websiteUrl?: string;
  vertical?: BusinessVertical;
  season?: BusinessSeason;
}

export interface BusinessProfile {
  name: string;
  town: string;
  industry: string;
  website: string | null;
  summary: string;
  brandVibe: string;
  address: string | null;
  hours: string | null;
}

export interface AuditScores {
  overall: number;
  seo: number;
  sentiment: number;
  competitive: number;
}

export interface QuickWin {
  title: string;
  impact: Impact;
  effort: string;
  detail: string;
}

export interface Competitor {
  name: string;
  website: string | null;
  positioning: string;
  strengths: string[];
  weaknesses: string[];
  edge: string;
}

export interface SourceRef {
  title: string;
  url: string;
}

export interface SiteImage {
  url: string;
  alt: string;
  source: string;
}

/**
 * A loose read of the current site's visual language. These are hints for the
 * site builder, never a template: colors, type, shape and button treatment.
 */
export interface StyleCues {
  /** Hex colors the site actually uses, most prominent first. */
  colors: string[];
  /** Typeface families detected in load links or CSS. */
  fonts: string[];
  mood: "serif" | "sans" | "mixed" | null;
  corners: "square" | "soft" | "round" | null;
  buttons: "solid" | "outline" | "mixed" | null;
  uppercaseHeadings: boolean;
  /** Host the cues were read from. */
  source: string;
}

/** A logo or icon taken from the business's own site for the replacement build. */
export interface LogoAsset {
  url: string;
  kind: "logo" | "icon";
  source: string;
}

export interface OwnerPhotoMeta {
  id: string;
  alt: string;
  /** Small data URL used for the audit workspace. */
  thumb: string;
  mime: string;
}

export interface OwnerPhoto extends OwnerPhotoMeta {
  /** Base64 payload without the data: prefix. */
  data: string;
}

export interface SitePage {
  filename: string;
  label: string;
  html: string;
}

export type MeasurementStatus = "pass" | "warn" | "fail" | "unknown";

export interface MeasurementCheck {
  id: string;
  label: string;
  status: MeasurementStatus;
  detail: string;
}

export interface PageSpeedSummary {
  performance: number | null;
  accessibility: number | null;
  seo: number | null;
  bestPractices: number | null;
  lcpMs: number | null;
  cls: number | null;
  tbtMs: number | null;
  fcpMs: number | null;
  speedIndexMs: number | null;
  totalBytes: number | null;
  fieldLcpMs: number | null;
  screenshot: string | null;
}

/**
 * A keyless load estimate built from the homepage's own HTML, headers and a
 * small sample of its assets. It stands in for PageSpeed when Google's shared
 * anonymous quota is exhausted, and is deliberately labelled as an estimate.
 */
export interface LoadProfile {
  score: number;
  ttfbMs: number | null;
  htmlBytes: number;
  transferBytes: number | null;
  sampledAssets: number;
  renderBlockingScripts: number;
  styleSheets: number;
  scripts: number;
  images: number;
  compressed: boolean;
  cacheable: boolean;
}

export interface SiteMeasurements {
  url: string;
  finalUrl: string;
  checkedAt: string;
  reachable: boolean;
  statusCode: number | null;
  https: boolean;
  pageSpeed: PageSpeedSummary | null;
  loadProfile?: LoadProfile | null;
  checks: MeasurementCheck[];
  notes: string[];
}

export type QualityStatus = "pass" | "warn" | "fail";

export interface QualityCheck {
  id: string;
  label: string;
  status: QualityStatus;
  detail: string;
}

export interface PageQuality {
  filename: string;
  label: string;
  checks: QualityCheck[];
  fixes: string[];
}

export type ClaimKind =
  | "phone"
  | "email"
  | "address"
  | "hours"
  | "review"
  | "service";

export type ClaimStatus = "verified" | "unverified";

export interface ClaimRecord {
  kind: ClaimKind;
  text: string;
  status: ClaimStatus;
  source?: string;
  note?: string;
}

export interface PageClaimLedger {
  filename: string;
  label: string;
  claims: ClaimRecord[];
  verified: number;
  unverified: number;
}

export interface ClaimLedger {
  pages: PageClaimLedger[];
  verified: number;
  unverified: number;
}

export interface QualityReport {
  pages: PageQuality[];
  passed: number;
  warnings: number;
  failed: number;
  claims?: ClaimLedger;
}

export interface AuditResult {
  business: BusinessProfile;
  scores: AuditScores;
  quickWins: QuickWin[];
  strengths: string[];
  gaps: string[];
  competitors: Competitor[];
  executiveBrief: string;
  websiteHtml: string;
  images?: SiteImage[];
  logo?: LogoAsset;
  style?: StyleCues;
  photos?: OwnerPhotoMeta[];
  pages?: SitePage[];
  measurements?: SiteMeasurements;
  quality?: QualityReport;
  playbook?: {
    vertical: BusinessVertical;
    season: BusinessSeason;
    label: string;
  };
  run?: {
    durationMs: number;
    phase: RunPhase;
    resumed: boolean;
  };
  sources: SourceRef[];
  warnings?: string[];
  generatedAt: string;
  mode: "live" | "demo";
  provider?: string;
  model?: string;
}

export interface AuditCheckpoint {
  business: BusinessProfile;
  siteText: string;
  digest: string;
  images: SiteImage[];
  logo?: LogoAsset | null;
  style?: StyleCues | null;
  sources: SourceRef[];
  measurements: SiteMeasurements | null;
  audit?: AuditResult;
}

export interface AuditSummary {
  id: string;
  createdAt: number;
  updatedAt: number;
  status: AuditStatus;
  businessName: string;
  town: string;
  websiteUrl: string | null;
  vertical: BusinessVertical;
  season: BusinessSeason;
  provider: string;
  model: string;
  overall: number | null;
  error: string | null;
}

export interface AuditDetail extends AuditSummary {
  input: AuditInput;
  result: AuditResult | null;
  pages: SitePage[];
  photos: OwnerPhotoMeta[];
  hasResearch: boolean;
  hasResult: boolean;
}

export type StreamEvent =
  | { type: "meta"; provider: string; model: string }
  | { type: "step"; id: StepId; status: StepStatus; detail?: string }
  | { type: "log"; text: string; level?: LogLevel }
  | { type: "partial"; data: AuditResult }
  | { type: "html"; chunk: string; reset?: boolean }
  | { type: "measure"; data: SiteMeasurements }
  | { type: "result"; data: AuditResult }
  | { type: "ping" }
  | { type: "error"; message: string };

export interface StepDef {
  id: StepId;
  label: string;
  short: string;
}

export const STEP_DEFS: StepDef[] = [
  {
    id: "scrape",
    label: "Read the supplied website and its key subpages",
    short: "Website & subpages",
  },
  {
    id: "social",
    label: "Review every public profile and review platform",
    short: "Profiles & reviews",
  },
  {
    id: "competitors",
    label: "Research 3 local competitors & benchmark offerings",
    short: "Local competitors",
  },
  {
    id: "synthesize",
    label: "Synthesize executive audit & prioritized action brief",
    short: "Executive audit",
  },
  {
    id: "website",
    label: "Generate the replacement site and its service pages",
    short: "New website",
  },
];

export function emptySteps(): { id: StepId; status: StepStatus; detail?: string }[] {
  return STEP_DEFS.map((s) => ({ id: s.id, status: "pending" as StepStatus }));
}

export interface LogEntry {
  id: number;
  time: string;
  text: string;
  level: LogLevel;
  /** The run step that emitted this line, when it belongs to one. */
  step?: StepId;
}

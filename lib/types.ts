export type StepId =
  | "scrape"
  | "social"
  | "competitors"
  | "synthesize"
  | "website";

export type StepStatus = "pending" | "active" | "done" | "error";
export type LogLevel = "info" | "tool" | "ok" | "warn" | "error";
export type Impact = "high" | "medium" | "low";

export interface AuditInput {
  businessName: string;
  town: string;
  websiteUrl?: string;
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
  sources: SourceRef[];
  warnings?: string[];
  generatedAt: string;
  mode: "live" | "demo";
  provider?: string;
  model?: string;
}

export type StreamEvent =
  | { type: "meta"; provider: string; model: string }
  | { type: "step"; id: StepId; status: StepStatus; detail?: string }
  | { type: "log"; text: string; level?: LogLevel }
  | { type: "partial"; data: AuditResult }
  | { type: "html"; chunk: string; reset?: boolean }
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
    label: "Read the official site and its key subpages",
    short: "Site & subpages",
  },
  {
    id: "social",
    label: "Analyze public social profiles & customer review sentiment",
    short: "Social & reviews",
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
    label: "Generate & render upgraded responsive website",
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
}

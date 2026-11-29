import { getCloudflareContext } from "@opennextjs/cloudflare";
import {
  getSeason,
  getVertical,
  isSeason,
  isVertical,
} from "./playbooks";
import type {
  AuditCheckpoint,
  AuditDetail,
  AuditInput,
  AuditResult,
  AuditStatus,
  AuditSummary,
  BusinessSeason,
  BusinessVertical,
  OwnerPhoto,
  OwnerPhotoMeta,
  SitePage,
} from "./types";

type D1Value = string | number | null;

interface D1PreparedStatement {
  bind(...values: D1Value[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
}

interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatement;
  batch(statements: D1PreparedStatement[]): Promise<unknown>;
}

interface AuditRow {
  id: string;
  created_at: number;
  updated_at: number;
  status: string;
  business_name: string;
  town: string;
  website_url: string | null;
  vertical: string;
  season: string;
  provider: string;
  model: string;
  overall: number | null;
  input_json: string;
  result_json: string | null;
  research_json: string | null;
  error: string | null;
}

interface PhotoRow {
  id: string;
  alt: string;
  thumb: string;
  mime: string;
  data?: string;
}

interface PageRow {
  filename: string;
  label: string;
  html: string;
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS audits (
    id TEXT PRIMARY KEY,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'queued',
    business_name TEXT NOT NULL,
    town TEXT NOT NULL,
    website_url TEXT,
    vertical TEXT NOT NULL DEFAULT 'other',
    season TEXT NOT NULL DEFAULT 'year_round',
    provider TEXT NOT NULL,
    model TEXT NOT NULL,
    overall INTEGER,
    input_json TEXT NOT NULL,
    result_json TEXT,
    research_json TEXT,
    error TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS audit_photos (
    id TEXT PRIMARY KEY,
    audit_id TEXT NOT NULL,
    sort INTEGER NOT NULL DEFAULT 0,
    alt TEXT NOT NULL DEFAULT '',
    mime TEXT NOT NULL,
    data TEXT NOT NULL,
    thumb TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS audit_pages (
    audit_id TEXT NOT NULL,
    filename TEXT NOT NULL,
    label TEXT NOT NULL,
    html TEXT NOT NULL,
    PRIMARY KEY (audit_id, filename)
  )`,
  `CREATE INDEX IF NOT EXISTS audits_created_idx ON audits(created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS audit_photos_audit_idx ON audit_photos(audit_id)`,
  `CREATE INDEX IF NOT EXISTS audit_pages_audit_idx ON audit_pages(audit_id)`,
];

let schemaPromise: Promise<void> | null = null;

export function databaseUnavailable(): string {
  return "The audits database is not available. Attach the D1 database to the Worker with the binding name DB, then redeploy.";
}

export function getDb(): D1DatabaseLike | null {
  try {
    const context = getCloudflareContext();
    const env = context.env as { DB?: D1DatabaseLike };
    return env.DB ?? null;
  } catch {
    return null;
  }
}

export async function ensureSchema(db: D1DatabaseLike): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      await db.batch(SCHEMA.map((statement) => db.prepare(statement)));
    })().catch((error) => {
      schemaPromise = null;
      throw error;
    });
  }
  await schemaPromise;
}

function asString(value: unknown, max = 500): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function summaryFromRow(row: AuditRow): AuditSummary {
  return {
    id: row.id,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
    status: (row.status as AuditStatus) ?? "queued",
    businessName: row.business_name,
    town: row.town,
    websiteUrl: row.website_url,
    vertical: isVertical(row.vertical) ? row.vertical : "other",
    season: isSeason(row.season) ? row.season : "year_round",
    provider: row.provider,
    model: row.model,
    overall: typeof row.overall === "number" ? row.overall : null,
    error: row.error,
  };
}

function parseResult(raw: string | null): AuditResult | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as AuditResult;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function parseResearch(raw: string | null): AuditCheckpoint | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as AuditCheckpoint;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function inputFrom(raw: string): AuditInput {
  try {
    const parsed = JSON.parse(raw) as AuditInput;
    return {
      businessName: asString(parsed.businessName, 120),
      town: asString(parsed.town, 80),
      ...(asString(parsed.websiteUrl, 300)
        ? { websiteUrl: asString(parsed.websiteUrl, 300) }
        : {}),
      vertical: isVertical(parsed.vertical) ? parsed.vertical : "other",
      season: isSeason(parsed.season) ? parsed.season : "year_round",
    };
  } catch {
    return { businessName: "", town: "", vertical: "other", season: "year_round" };
  }
}

export interface CreateAuditArgs {
  input: AuditInput;
  provider: string;
  model: string;
  photos: { alt: string; mime: string; data: string; thumb: string }[];
}

export async function createAudit(
  db: D1DatabaseLike,
  args: CreateAuditArgs,
): Promise<string> {
  await ensureSchema(db);
  const id = crypto.randomUUID();
  const now = Date.now();
  const vertical = isVertical(args.input.vertical) ? args.input.vertical : "other";
  const season = isSeason(args.input.season) ? args.input.season : "year_round";
  const input: AuditInput = {
    businessName: asString(args.input.businessName, 120),
    town: asString(args.input.town, 80) || "Vermont",
    ...(asString(args.input.websiteUrl, 300)
      ? { websiteUrl: asString(args.input.websiteUrl, 300) }
      : {}),
    vertical,
    season,
  };

  const statements: D1PreparedStatement[] = [
    db
      .prepare(
        `INSERT INTO audits
          (id, created_at, updated_at, status, business_name, town, website_url,
           vertical, season, provider, model, overall, input_json, result_json,
           research_json, error)
         VALUES (?, ?, ?, 'queued', ?, ?, ?, ?, ?, ?, ?, NULL, ?, NULL, NULL, NULL)`,
      )
      .bind(
        id,
        now,
        now,
        input.businessName,
        input.town,
        input.websiteUrl ?? null,
        vertical,
        season,
        args.provider,
        args.model,
        JSON.stringify(input),
      ),
  ];

  args.photos.slice(0, 4).forEach((photo, index) => {
    if (!photo.data || photo.data.length > 1_200_000) return;
    statements.push(
      db
        .prepare(
          `INSERT INTO audit_photos (id, audit_id, sort, alt, mime, data, thumb)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          crypto.randomUUID(),
          id,
          index,
          asString(photo.alt, 160),
          photo.mime || "image/jpeg",
          photo.data,
          photo.thumb,
        ),
    );
  });

  await db.batch(statements);
  return id;
}

export async function listAudits(db: D1DatabaseLike): Promise<AuditSummary[]> {
  await ensureSchema(db);
  const result = await db
    .prepare(
      `SELECT id, created_at, updated_at, status, business_name, town, website_url,
              vertical, season, provider, model, overall, input_json, result_json,
              research_json, error
         FROM audits
        ORDER BY created_at DESC
        LIMIT 60`,
    )
    .all<AuditRow>();
  return (result.results ?? []).map(summaryFromRow);
}

export async function getAuditSummary(
  db: D1DatabaseLike,
  id: string,
): Promise<AuditSummary | null> {
  const row = await db
    .prepare(
      `SELECT id, created_at, updated_at, status, business_name, town, website_url,
              vertical, season, provider, model, overall, input_json, result_json,
              research_json, error
         FROM audits WHERE id = ?`,
    )
    .bind(id)
    .first<AuditRow>();
  return row ? summaryFromRow(row) : null;
}

export async function getAuditDetail(
  db: D1DatabaseLike,
  id: string,
): Promise<AuditDetail | null> {
  await ensureSchema(db);
  const row = await db
    .prepare(
      `SELECT id, created_at, updated_at, status, business_name, town, website_url,
              vertical, season, provider, model, overall, input_json, result_json,
              research_json, error
         FROM audits WHERE id = ?`,
    )
    .bind(id)
    .first<AuditRow>();
  if (!row) return null;

  const [pageResult, photoResult] = await Promise.all([
    db
      .prepare(
        `SELECT filename, label, html FROM audit_pages
          WHERE audit_id = ?
          ORDER BY CASE filename WHEN 'index.html' THEN 0 ELSE 1 END, filename`,
      )
      .bind(id)
      .all<PageRow>(),
    db
      .prepare(
        `SELECT id, alt, thumb, mime FROM audit_photos
          WHERE audit_id = ? ORDER BY sort ASC`,
      )
      .bind(id)
      .all<PhotoRow>(),
  ]);

  const result = parseResult(row.result_json);
  let pages: SitePage[] = (pageResult.results ?? []).map((page) => ({
    filename: page.filename,
    label: page.label,
    html: page.html,
  }));
  if (!pages.length && result?.websiteHtml) {
    pages = [{ filename: "index.html", label: "Home", html: result.websiteHtml }];
  }
  const photos: OwnerPhotoMeta[] = (photoResult.results ?? []).map((photo) => ({
    id: photo.id,
    alt: photo.alt,
    thumb: photo.thumb,
    mime: photo.mime,
  }));

  return {
    ...summaryFromRow(row),
    input: inputFrom(row.input_json),
    result,
    pages,
    photos,
    hasResearch: Boolean(row.research_json),
    hasResult: Boolean(result),
  };
}

export interface RunData {
  summary: AuditSummary;
  input: AuditInput;
  result: AuditResult | null;
  research: AuditCheckpoint | null;
  photos: OwnerPhoto[];
}

export async function getRunData(
  db: D1DatabaseLike,
  id: string,
): Promise<RunData | null> {
  await ensureSchema(db);
  const row = await db
    .prepare(
      `SELECT id, created_at, updated_at, status, business_name, town, website_url,
              vertical, season, provider, model, overall, input_json, result_json,
              research_json, error
         FROM audits WHERE id = ?`,
    )
    .bind(id)
    .first<AuditRow>();
  if (!row) return null;

  const photoResult = await db
    .prepare(
      `SELECT id, alt, thumb, mime, data FROM audit_photos
        WHERE audit_id = ? ORDER BY sort ASC`,
    )
    .bind(id)
    .all<PhotoRow>();

  return {
    summary: summaryFromRow(row),
    input: inputFrom(row.input_json),
    result: parseResult(row.result_json),
    research: parseResearch(row.research_json),
    photos: (photoResult.results ?? []).map((photo) => ({
      id: photo.id,
      alt: photo.alt,
      thumb: photo.thumb,
      mime: photo.mime,
      data: photo.data ?? "",
    })),
  };
}

export async function markRunning(
  db: D1DatabaseLike,
  id: string,
  provider: string,
  model: string,
): Promise<void> {
  await db
    .prepare(
      `UPDATE audits
          SET status = 'running', provider = ?, model = ?, error = NULL, updated_at = ?
        WHERE id = ?`,
    )
    .bind(provider, model, Date.now(), id)
    .run();
}

export async function saveCheckpoint(
  db: D1DatabaseLike,
  id: string,
  checkpoint: AuditCheckpoint,
): Promise<void> {
  const audit = checkpoint.audit;
  const resultJson = audit
    ? JSON.stringify({ ...audit, pages: undefined })
    : null;
  const statements: D1PreparedStatement[] = [
    db
      .prepare(
        `UPDATE audits
            SET research_json = ?, updated_at = ?,
                result_json = COALESCE(?, result_json),
                overall = COALESCE(?, overall)
          WHERE id = ?`,
      )
      .bind(
        JSON.stringify({ ...checkpoint, audit: undefined }),
        Date.now(),
        resultJson,
        audit ? audit.scores.overall : null,
        id,
      ),
  ];
  if (audit) {
    statements.push(...pageStatements(db, id, pagesFromResult(audit)));
  }
  await db.batch(statements);
}

function pagesFromResult(result: AuditResult): SitePage[] {
  if (result.pages?.length) return result.pages;
  if (result.websiteHtml) {
    return [{ filename: "index.html", label: "Home", html: result.websiteHtml }];
  }
  return [];
}

function pageStatements(
  db: D1DatabaseLike,
  id: string,
  pages: SitePage[],
): D1PreparedStatement[] {
  const statements: D1PreparedStatement[] = [
    db.prepare("DELETE FROM audit_pages WHERE audit_id = ?").bind(id),
  ];
  if (!pages.length) return statements;
  statements.push(
    ...pages.map((page) =>
      db
        .prepare(
          `INSERT OR REPLACE INTO audit_pages (audit_id, filename, label, html)
           VALUES (?, ?, ?, ?)`,
        )
        .bind(id, page.filename, page.label, page.html),
    ),
  );
  return statements;
}

export async function saveResult(
  db: D1DatabaseLike,
  id: string,
  result: AuditResult,
  pages: SitePage[],
): Promise<void> {
  const stored = { ...result, pages: undefined };
  await db.batch([
    db
      .prepare(
        `UPDATE audits
            SET status = 'complete', result_json = ?, overall = ?, error = NULL,
                updated_at = ?
          WHERE id = ?`,
      )
      .bind(JSON.stringify(stored), result.scores.overall, Date.now(), id),
    ...pageStatements(db, id, pages),
  ]);
}

export async function saveError(
  db: D1DatabaseLike,
  id: string,
  message: string,
  partial?: AuditResult | null,
): Promise<void> {
  if (partial) {
    await db
      .prepare(
        `UPDATE audits
            SET status = 'error', error = ?, result_json = ?, overall = ?, updated_at = ?
          WHERE id = ?`,
      )
      .bind(
        message.slice(0, 500),
        JSON.stringify({ ...partial, pages: undefined }),
        partial.scores.overall,
        Date.now(),
        id,
      )
      .run();
    return;
  }
  await db
    .prepare(
      `UPDATE audits SET status = 'error', error = ?, updated_at = ? WHERE id = ?`,
    )
    .bind(message.slice(0, 500), Date.now(), id)
    .run();
}

export type DeleteAuditResult = "deleted" | "missing" | "running";

export async function deleteAudit(
  db: D1DatabaseLike,
  id: string,
): Promise<DeleteAuditResult> {
  await ensureSchema(db);
  const row = await db
    .prepare("SELECT status FROM audits WHERE id = ?")
    .bind(id)
    .first<{ status: string }>();
  if (!row) return "missing";
  if (row.status === "running") return "running";

  await db.batch([
    db.prepare("DELETE FROM audit_pages WHERE audit_id = ?").bind(id),
    db.prepare("DELETE FROM audit_photos WHERE audit_id = ?").bind(id),
    db.prepare("DELETE FROM audits WHERE id = ?").bind(id),
  ]);
  return "deleted";
}

export function playbookNames(
  vertical: BusinessVertical,
  season: BusinessSeason,
): { vertical: string; season: string } {
  return { vertical: getVertical(vertical).label, season: getSeason(season).label };
}

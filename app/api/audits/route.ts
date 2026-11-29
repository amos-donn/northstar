import {
  createAudit,
  databaseUnavailable,
  getDb,
  listAudits,
} from "@/lib/audit-store";
import { isSeason, isVertical } from "@/lib/playbooks";
import { getProvider, isProviderId, modelName } from "@/lib/providers";
import type { BusinessSeason, BusinessVertical } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_PHOTOS = 4;
const MAX_PHOTO_CHARS = 1_100_000;
const MAX_THUMB_CHARS = 260_000;

interface PhotoBody {
  alt?: unknown;
  dataUrl?: unknown;
  thumb?: unknown;
}

interface Body {
  businessName?: unknown;
  town?: unknown;
  websiteUrl?: unknown;
  vertical?: unknown;
  season?: unknown;
  provider?: unknown;
  model?: unknown;
  photos?: unknown;
}

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function compact(value: unknown, max: number): string {
  return typeof value === "string"
    ? value.replace(/\s+/g, "").slice(0, max)
    : "";
}

function parseImage(
  value: unknown,
  maxChars: number,
): { mime: string; base64: string } | null {
  if (typeof value !== "string" || value.length > maxChars) return null;
  const match = value.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  if (!match[2] || match[2].length < 200) return null;
  return {
    mime: match[1] === "image/jpg" ? "image/jpeg" : match[1],
    base64: match[2],
  };
}

export async function GET() {
  const db = getDb();
  if (!db) {
    return Response.json({ error: databaseUnavailable() }, { status: 503 });
  }
  try {
    const audits = await listAudits(db);
    return Response.json(
      { audits },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[audits] list failed", error instanceof Error ? error.message : error);
    return Response.json(
      { error: "The saved audits could not be read from the database." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const db = getDb();
  if (!db) {
    return Response.json({ error: databaseUnavailable() }, { status: 503 });
  }

  const businessName = clean(body.businessName, 120);
  const town = clean(body.town, 80);
  const websiteUrl = clean(body.websiteUrl, 300);

  if (businessName.length < 2) {
    return Response.json(
      { error: "A business name is required." },
      { status: 400 },
    );
  }
  if (town.length < 2) {
    return Response.json(
      { error: "A town or city is required." },
      { status: 400 },
    );
  }
  if (
    websiteUrl &&
    !/^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}([/?#].*)?$/i.test(
      websiteUrl.replace(/^https?:\/\//i, ""),
    )
  ) {
    return Response.json(
      { error: "That website URL doesn't look valid." },
      { status: 400 },
    );
  }

  if (!isProviderId(body.provider)) {
    return Response.json(
      { error: "Choose an AI provider before starting the audit." },
      { status: 400 },
    );
  }
  const provider = body.provider;
  const model = modelName(provider, clean(body.model, 120));

  const vertical: BusinessVertical = isVertical(body.vertical)
    ? body.vertical
    : "other";
  const season: BusinessSeason = isSeason(body.season)
    ? body.season
    : "year_round";

  const rawPhotos = Array.isArray(body.photos) ? body.photos : [];
  if (rawPhotos.length > MAX_PHOTOS) {
    return Response.json(
      { error: `Add up to ${MAX_PHOTOS} photos.` },
      { status: 400 },
    );
  }

  const photos: { alt: string; mime: string; data: string; thumb: string }[] = [];
  for (const raw of rawPhotos as PhotoBody[]) {
    const full = parseImage(raw?.dataUrl, MAX_PHOTO_CHARS);
    if (!full) {
      return Response.json(
        { error: "One of the photos could not be read. Use a JPEG, PNG or WebP under 2 MB." },
        { status: 400 },
      );
    }
    const thumb = parseImage(raw?.thumb, MAX_THUMB_CHARS);
    photos.push({
      alt: clean(raw?.alt, 160),
      mime: full.mime,
      data: full.base64,
      thumb: thumb
        ? `data:${thumb.mime};base64,${thumb.base64}`
        : `data:${full.mime};base64,${full.base64}`,
    });
  }

  try {
    const id = await createAudit(db, {
      input: {
        businessName,
        town,
        ...(websiteUrl ? { websiteUrl } : {}),
        vertical,
        season,
      },
      provider,
      model,
      photos,
    });
    return Response.json(
      { id },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error(
      "[audits] create failed",
      error instanceof Error ? error.message : error,
    );
    return Response.json(
      {
        error:
          "The audit could not be saved. Check the D1 binding and try again.",
      },
      { status: 500 },
    );
  }
}

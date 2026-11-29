import {
  createAudit,
  databaseUnavailable,
  getDb,
  getRunData,
} from "@/lib/audit-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function auditId(id: string): string | null {
  return id && id.length <= 80 ? id : null;
}

/**
 * Start a fresh audit from a saved one. The brief and owner photos are copied,
 * research starts over, and the original audit is left untouched.
 */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: rawId } = await params;
  const id = auditId(rawId);
  if (!id) {
    return Response.json({ error: "Invalid audit id." }, { status: 400 });
  }

  const db = getDb();
  if (!db) {
    return Response.json({ error: databaseUnavailable() }, { status: 503 });
  }

  try {
    const source = await getRunData(db, id);
    if (!source) {
      return Response.json(
        { error: "That audit was not found." },
        { status: 404 },
      );
    }
    if (source.summary.status === "running") {
      return Response.json(
        {
          error:
            "This audit is still running. Stop the run before redoing it.",
        },
        { status: 409 },
      );
    }

    const newId = await createAudit(db, {
      input: source.input,
      provider: source.summary.provider,
      model: source.summary.model,
      photos: source.photos.map((photo) => ({
        alt: photo.alt,
        mime: photo.mime,
        data: photo.data,
        thumb: photo.thumb,
      })),
    });

    return Response.json(
      { id: newId },
      {
        status: 201,
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch (error) {
    console.error(
      "[audits] redo failed",
      error instanceof Error ? error.message : error,
    );
    return Response.json(
      { error: "The audit could not be copied. Try again." },
      { status: 500 },
    );
  }
}

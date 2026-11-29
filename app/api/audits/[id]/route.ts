import {
  databaseUnavailable,
  deleteAudit,
  getAuditDetail,
  getDb,
} from "@/lib/audit-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function auditId(id: string): string | null {
  return id && id.length <= 80 ? id : null;
}

export async function GET(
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
    const audit = await getAuditDetail(db, id);
    if (!audit) {
      return Response.json({ error: "That audit was not found." }, { status: 404 });
    }
    return Response.json(
      { audit },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error(
      "[audits] detail failed",
      error instanceof Error ? error.message : error,
    );
    return Response.json(
      { error: "The saved audit could not be read from the database." },
      { status: 500 },
    );
  }
}

export async function DELETE(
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
    const result = await deleteAudit(db, id);
    if (result === "missing") {
      return Response.json({ error: "That audit was not found." }, { status: 404 });
    }
    if (result === "running") {
      return Response.json(
        {
          error:
            "This audit is still running. Stop the run before deleting it.",
        },
        { status: 409 },
      );
    }
    return Response.json(
      { deleted: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error(
      "[audits] delete failed",
      error instanceof Error ? error.message : error,
    );
    return Response.json(
      { error: "The audit could not be deleted. Try again." },
      { status: 500 },
    );
  }
}

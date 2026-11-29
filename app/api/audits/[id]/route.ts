import {
  databaseUnavailable,
  getAuditDetail,
  getDb,
} from "@/lib/audit-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!id || id.length > 80) {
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

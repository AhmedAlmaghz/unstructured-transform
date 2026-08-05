import { db } from "@/db";
import { extractions } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

function parseId(idParam: string): number | null {
  const id = Number(idParam);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id: idParam } = await params;
    const id = parseId(idParam);
    if (id === null) {
      return Response.json({ error: "معرّف غير صالح." }, { status: 400 });
    }

    const [row] = await db
      .select()
      .from(extractions)
      .where(eq(extractions.id, id));
    if (!row) {
      return Response.json(
        { error: "لم يتم العثور على السجل." },
        { status: 404 },
      );
    }

    return Response.json({ item: row });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "خطأ في الخادم." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id: idParam } = await params;
    const id = parseId(idParam);
    if (id === null) {
      return Response.json({ error: "معرّف غير صالح." }, { status: 400 });
    }

    await db.delete(extractions).where(eq(extractions.id, id));
    return Response.json({ ok: true });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "خطأ في الخادم." },
      { status: 500 },
    );
  }
}

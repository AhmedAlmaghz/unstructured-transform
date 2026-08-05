import { db } from "@/db";
import { extractions } from "@/db/schema";
import { desc } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const rows = await db
      .select({
        id: extractions.id,
        sourceType: extractions.sourceType,
        sourceName: extractions.sourceName,
        sourceUrl: extractions.sourceUrl,
        status: extractions.status,
        strategy: extractions.strategy,
        chunkingStrategy: extractions.chunkingStrategy,
        elementCount: extractions.elementCount,
        pageCount: extractions.pageCount,
        fileSizeBytes: extractions.fileSizeBytes,
        errorMessage: extractions.errorMessage,
        createdAt: extractions.createdAt,
      })
      .from(extractions)
      .orderBy(desc(extractions.createdAt))
      .limit(50);

    return Response.json({ items: rows });
  } catch (err) {
    return Response.json(
      { items: [], error: err instanceof Error ? err.message : "خطأ في الخادم." },
      { status: 500 },
    );
  }
}

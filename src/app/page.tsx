import { db } from "@/db";
import { extractions } from "@/db/schema";
import { desc } from "drizzle-orm";
import ExtractorApp from "@/components/ExtractorApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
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

  const initialHistory = rows.map((row) => ({
    ...row,
    createdAt: row.createdAt.toISOString(),
  }));

  return <ExtractorApp initialHistory={initialHistory} />;
}

import { db } from "@/db";
import { extractions } from "@/db/schema";
import {
  elementsToMarkdown,
  extractPageCount,
  partitionFile,
  UnstructuredApiError,
} from "@/lib/unstructured";
import { eq } from "drizzle-orm";

function eqId(id: number) {
  return eq(extractions.id, id);
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

export const dynamic = "force-dynamic";

function filenameFromUrl(url: string): string {
  try {
    const u = new URL(url);
    const last = u.pathname.split("/").filter(Boolean).pop();
    return last || u.hostname;
  } catch {
    return "remote-file";
  }
}

export async function POST(request: Request) {
  // Top-level try-catch to always return JSON, never HTML error pages
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json(
      { error: "فشل قراءة بيانات الطلب. تأكد من إرسال البيانات بشكل صحيح." },
      { status: 400 },
    );
  }

  try {
    const file = formData.get("file");
    const sourceUrl = formData.get("url")?.toString().trim() || "";
    const apiKey = formData.get("apiKey")?.toString().trim() || undefined;
    const apiUrl = formData.get("apiUrl")?.toString().trim() || undefined;
    const strategy = formData.get("strategy")?.toString().trim() || "auto";
    const chunkingStrategyRaw = formData
      .get("chunkingStrategy")
      ?.toString()
      .trim();
    const chunkingStrategy =
      chunkingStrategyRaw && chunkingStrategyRaw !== "none"
        ? chunkingStrategyRaw
        : undefined;
    const languagesRaw = formData.get("languages")?.toString().trim();
    const languages = languagesRaw
      ? languagesRaw
          .split(",")
          .map((l) => l.trim())
          .filter(Boolean)
      : undefined;

    let buffer: Buffer;
    let filename: string;
    let mimeType: string | undefined;
    let sourceType: "upload" | "url";

    if (file instanceof File && file.size > 0) {
      sourceType = "upload";
      filename = file.name || "document";
      mimeType = file.type || undefined;
      buffer = Buffer.from(await file.arrayBuffer());
    } else if (sourceUrl) {
      sourceType = "url";
      let res: Response;
      try {
        res = await fetch(sourceUrl, { redirect: "follow" });
      } catch (err) {
        return Response.json(
          {
            error: `تعذّر تحميل الملف من الرابط المحدد: ${
              err instanceof Error ? err.message : String(err)
            }`,
          },
          { status: 400 },
        );
      }
      if (!res.ok) {
        return Response.json(
          {
            error: `تعذّر تحميل الملف من الرابط (رمز الحالة ${res.status}).`,
          },
          { status: 400 },
        );
      }
      const disposition = res.headers.get("content-disposition");
      const dispositionMatch = disposition?.match(
        /filename\*?=(?:UTF-8''|")?([^";]+)/i,
      );
      filename = dispositionMatch
        ? decodeURIComponent(dispositionMatch[1].replace(/"/g, ""))
        : filenameFromUrl(sourceUrl);
      mimeType = res.headers.get("content-type") || undefined;
      buffer = Buffer.from(await res.arrayBuffer());
    } else {
      return Response.json(
        { error: "الرجاء رفع ملف أو إدخال رابط ملف صالح." },
        { status: 400 },
      );
    }

    if (buffer.byteLength === 0) {
      return Response.json(
        { error: "الملف فارغ أو تعذّرت قراءته." },
        { status: 400 },
      );
    }

    const [pendingRow] = await db
      .insert(extractions)
      .values({
        sourceType,
        sourceName: filename,
        sourceUrl: sourceType === "url" ? sourceUrl : null,
        status: "processing",
        strategy,
        chunkingStrategy: chunkingStrategy || null,
        fileSizeBytes: buffer.byteLength,
      })
      .returning({ id: extractions.id });

    try {
      const elements = await partitionFile(buffer, filename, mimeType, {
        apiKey,
        apiUrl,
        strategy,
        chunkingStrategy,
        languages,
      });

      const pageCount = extractPageCount(elements);
      const markdown = elementsToMarkdown(elements, {
        sourceName: filename,
        sourceUrl: sourceType === "url" ? sourceUrl || undefined : undefined,
        extractedAt: new Date().toISOString(),
        elementCount: elements.length,
        pageCount,
      });

      const [updated] = await db
        .update(extractions)
        .set({
          status: "success",
          markdown,
          elementCount: elements.length,
          pageCount,
          rawElements: elements,
        })
        .where(eqId(pendingRow.id))
        .returning();

      return Response.json({ item: updated });
    } catch (err) {
      const message =
        err instanceof UnstructuredApiError
          ? `${err.message}${err.details ? ` — ${truncate(err.details, 500)}` : ""}`
          : err instanceof Error
            ? err.message
            : String(err);

      const [updated] = await db
        .update(extractions)
        .set({ status: "error", errorMessage: message })
        .where(eqId(pendingRow.id))
        .returning();

      return Response.json(
        { item: updated, error: message },
        { status: 502 },
      );
    }
  } catch (err) {
    // Catch-all for unexpected errors
    const message =
      err instanceof Error ? err.message : "حدث خطأ غير متوقع في الخادم.";
    return Response.json({ error: message }, { status: 500 });
  }
}

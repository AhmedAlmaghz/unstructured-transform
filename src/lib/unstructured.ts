import * as cheerio from "cheerio";

// Default public "Partition" endpoint for the Unstructured API. Users can
// override this (for example with their own dedicated Unstructured
// Transform API URL such as https://platform-api.transform.unstructured.io/api/v1)
// through the UI or the UNSTRUCTURED_API_URL environment variable.
export const DEFAULT_UNSTRUCTURED_API_URL =
  "https://api.unstructuredapp.io/general/v0/general";

export type UnstructuredElement = {
  type?: string;
  text?: string;
  element_id?: string;
  metadata?: {
    page_number?: number;
    category_depth?: number;
    text_as_html?: string;
    filename?: string;
    languages?: string[];
    link_texts?: string[];
    link_urls?: string[];
    orig_elements?: unknown;
    [key: string]: unknown;
  };
  [key: string]: unknown;
};

export type ExtractOptions = {
  apiUrl?: string;
  apiKey?: string;
  strategy?: string;
  chunkingStrategy?: string;
  languages?: string[];
  includePageBreaks?: boolean;
};

export class UnstructuredApiError extends Error {
  status?: number;
  details?: string;
  constructor(message: string, status?: number, details?: string) {
    super(message);
    this.name = "UnstructuredApiError";
    this.status = status;
    this.details = details;
  }
}

/**
 * Sends a file's bytes to the Unstructured API (Partition endpoint) and
 * returns the parsed list of document elements.
 */
export async function partitionFile(
  fileBuffer: Buffer,
  filename: string,
  mimeType: string | undefined,
  options: ExtractOptions,
): Promise<UnstructuredElement[]> {
  const apiUrl = options.apiUrl?.trim() || DEFAULT_UNSTRUCTURED_API_URL;
  const apiKey = options.apiKey?.trim() || process.env.UNSTRUCTURED_API_KEY;

  if (!apiKey) {
    throw new UnstructuredApiError(
      "مفتاح Unstructured API غير موجود. الرجاء إدخاله في الإعدادات أو ضبط متغير البيئة UNSTRUCTURED_API_KEY.",
      401,
    );
  }

  const form = new FormData();
  const blob = new Blob([new Uint8Array(fileBuffer)], {
    type: mimeType || "application/octet-stream",
  });
  form.append("files", blob, filename);
  form.append("output_format", "application/json");
  form.append("strategy", options.strategy || "auto");
  form.append("pdf_infer_table_structure", "true");
  form.append("unique_element_ids", "true");
  form.append(
    "include_page_breaks",
    options.includePageBreaks === false ? "false" : "true",
  );

  if (options.chunkingStrategy && options.chunkingStrategy !== "none") {
    form.append("chunking_strategy", options.chunkingStrategy);
  }

  if (options.languages && options.languages.length > 0) {
    for (const lang of options.languages) {
      form.append("languages[]", lang);
    }
  }

  let response: Response;
  try {
    response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "unstructured-api-key": apiKey,
        accept: "application/json",
      },
      body: form,
    });
  } catch (err) {
    throw new UnstructuredApiError(
      `تعذّر الاتصال بخدمة Unstructured API: ${
        err instanceof Error ? err.message : String(err)
      }`,
    );
  }

  if (!response.ok) {
    let details = "";
    try {
      details = await response.text();
    } catch {
      // ignore
    }
    throw new UnstructuredApiError(
      `فشل طلب Unstructured API (رمز الحالة ${response.status})`,
      response.status,
      details,
    );
  }

  // Parse response safely
  const responseText = await response.text();
  
  // Check if response is HTML instead of JSON
  if (responseText.trim().toLowerCase().startsWith("<!doctype") || 
      responseText.trim().toLowerCase().startsWith("<html")) {
    throw new UnstructuredApiError(
      "Unstructured API أرجع صفحة HTML بدلاً من البيانات. تأكد من صحة رابط API.",
      response.status,
      responseText.slice(0, 200),
    );
  }
  
  let data: unknown;
  try {
    data = JSON.parse(responseText);
  } catch {
    throw new UnstructuredApiError(
      "فشل تحليل استجابة Unstructured API.",
      response.status,
      responseText.slice(0, 200),
    );
  }
  
  if (!Array.isArray(data)) {
    throw new UnstructuredApiError(
      "استجابة غير متوقعة من Unstructured API.",
      response.status,
      JSON.stringify(data).slice(0, 200),
    );
  }
  return data as UnstructuredElement[];
}

/** Converts a very small subset of HTML tables into GitHub-flavoured Markdown tables. */
function htmlTableToMarkdown(html: string): string {
  try {
    const $ = cheerio.load(html, { xmlMode: false });
    const rows: string[][] = [];
    $("tr").each((_, tr) => {
      const cells: string[] = [];
      $(tr)
        .find("th,td")
        .each((__, cell) => {
          const text = $(cell).text().replace(/\s+/g, " ").trim();
          cells.push(text.replace(/\|/g, "\\|"));
        });
      if (cells.length > 0) rows.push(cells);
    });

    if (rows.length === 0) return html;

    const colCount = Math.max(...rows.map((r) => r.length));
    const normalized = rows.map((r) => {
      const copy = [...r];
      while (copy.length < colCount) copy.push("");
      return copy;
    });

    const header = normalized[0];
    const body = normalized.slice(1);

    const lines = [
      `| ${header.join(" | ")} |`,
      `| ${header.map(() => "---").join(" | ")} |`,
      ...body.map((r) => `| ${r.join(" | ")} |`),
    ];
    return lines.join("\n");
  } catch {
    return html;
  }
}

function escapeMarkdownInline(text: string): string {
  return text.replace(/([*_`])/g, "\\$1");
}

const HEADING_LEVEL_FOR_DEPTH = (depth: number | undefined) => {
  const level = Math.min(6, Math.max(1, (depth ?? 0) + 1));
  return "#".repeat(level);
};

export type ExtractedDocMeta = {
  sourceName: string;
  sourceUrl?: string | null;
  extractedAt: string;
  elementCount: number;
  pageCount: number | null;
};

/**
 * Converts the list of Unstructured elements into a clean, well-structured
 * Markdown document, including a YAML front-matter block with metadata.
 */
export function elementsToMarkdown(
  elements: UnstructuredElement[],
  meta: ExtractedDocMeta,
): string {
  const lines: string[] = [];

  lines.push("---");
  lines.push(`title: "${meta.sourceName.replace(/"/g, '\\"')}"`);
  if (meta.sourceUrl) lines.push(`source_url: "${meta.sourceUrl}"`);
  lines.push(`extracted_at: "${meta.extractedAt}"`);
  lines.push(`elements: ${meta.elementCount}`);
  if (meta.pageCount) lines.push(`pages: ${meta.pageCount}`);
  lines.push(`generator: "unstructured.io"`);
  lines.push("---");
  lines.push("");
  lines.push(`# ${meta.sourceName}`);
  lines.push("");

  let currentPage: number | undefined;
  let inList = false;

  for (const el of elements) {
    const type = el.type || "UncategorizedText";
    const text = (el.text || "").trim();
    const page = el.metadata?.page_number;

    if (page !== undefined && page !== currentPage) {
      if (currentPage !== undefined) {
        lines.push("");
        lines.push(`<!-- page ${page} -->`);
        lines.push("");
      }
      currentPage = page;
    }

    if (type !== "ListItem" && inList) {
      lines.push("");
      inList = false;
    }

    switch (type) {
      case "Title": {
        const depth = el.metadata?.category_depth as number | undefined;
        lines.push(`${HEADING_LEVEL_FOR_DEPTH(depth)} ${text}`);
        lines.push("");
        break;
      }
      case "Header": {
        lines.push(`## ${text}`);
        lines.push("");
        break;
      }
      case "ListItem": {
        if (!inList) inList = true;
        lines.push(`- ${text}`);
        break;
      }
      case "Table": {
        const html = el.metadata?.text_as_html;
        lines.push(html ? htmlTableToMarkdown(html) : text);
        lines.push("");
        break;
      }
      case "Image":
      case "Picture":
      case "FigureCaption": {
        if (type === "FigureCaption") {
          lines.push(`*${text}*`);
        } else {
          lines.push(`> 🖼️ ${text || "صورة مستخرجة من المستند"}`);
        }
        lines.push("");
        break;
      }
      case "Formula": {
        lines.push("```");
        lines.push(text);
        lines.push("```");
        lines.push("");
        break;
      }
      case "PageBreak": {
        lines.push("---");
        lines.push("");
        break;
      }
      case "Address":
      case "EmailAddress": {
        lines.push(`> ${text}`);
        lines.push("");
        break;
      }
      case "NarrativeText":
      case "UncategorizedText":
      default: {
        if (text) {
          lines.push(escapeMarkdownInline(text));
          lines.push("");
        }
        break;
      }
    }
  }

  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
}

export function extractPageCount(elements: UnstructuredElement[]): number | null {
  let max = 0;
  for (const el of elements) {
    const page = el.metadata?.page_number;
    if (typeof page === "number" && page > max) max = page;
  }
  return max > 0 ? max : null;
}

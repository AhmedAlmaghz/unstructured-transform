import {
  pgTable,
  serial,
  text,
  timestamp,
  integer,
  jsonb,
} from "drizzle-orm/pg-core";

// Stores every extraction job submitted by a user, either from an uploaded
// file or from a remote URL, along with the resulting Markdown produced by
// the Unstructured API.
export const extractions = pgTable("extractions", {
  id: serial("id").primaryKey(),
  sourceType: text("source_type").notNull(), // "upload" | "url"
  sourceName: text("source_name").notNull(), // original filename
  sourceUrl: text("source_url"), // remote url, when applicable
  status: text("status").notNull().default("processing"), // processing | success | error
  strategy: text("strategy").notNull().default("auto"),
  chunkingStrategy: text("chunking_strategy"),
  markdown: text("markdown"),
  elementCount: integer("element_count"),
  pageCount: integer("page_count"),
  fileSizeBytes: integer("file_size_bytes"),
  errorMessage: text("error_message"),
  rawElements: jsonb("raw_elements"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Extraction = typeof extractions.$inferSelect;
export type NewExtraction = typeof extractions.$inferInsert;

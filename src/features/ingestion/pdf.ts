import { promisify } from "node:util";
import { execFile } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { AppDb } from "../../server/db/client";
import { one } from "../../server/db/queries";
import { AppError } from "../../server/errors";
import { pythonBin } from "../../server/config";
import { getDocument, storageDir } from "../documents/service";
import { materialize } from "../../server/hosted-library";
import { extractBoundPdf, PageSchema, pdfError } from "./pdf-service";
const run = promisify(execFile);
export type ExtractedPage = z.infer<typeof PageSchema> & {
  pageAssetId: string;
  imagePath: string;
};
export type ExtractedDocument = { documentId: string; pages: ExtractedPage[] };
export async function extractPdf(
  db: AppDb,
  documentId: string,
): Promise<ExtractedDocument> {
  const cached = one<{ contentJson: string }>(
    db,
    "SELECT contentJson FROM extractionCache WHERE documentId=? AND version='pdf-v1'",
    documentId,
  );
  if (cached) {
    const result: ExtractedDocument = JSON.parse(cached.contentJson);
    for (const page of result.pages)
      page.imagePath = path.join(
        storageDir(db),
        documentId + "-pages",
        page.file,
      );
    return result;
  }
  const d = getDocument(db, documentId);
  if (d.mime !== "application/pdf")
    throw new AppError("invalid_pdf", "Expected a PDF.");
  const out = path.join(storageDir(db), `${d.id}-pages`);
  mkdirSync(out, { recursive: true });
  const input = await materialize(db, d.storageKey);
  const service = process.env.PDF_SERVICE_URL;
  let parsed;
  try {
    if (service) {
      parsed = await extractBoundPdf(service, input, out);
    } else {
      if (process.env.VERCEL === "1")
        throw new AppError(
          "pdf_unavailable",
          "Missing PDF service binding.",
          503,
        );
      const { stdout } = await run(
        pythonBin(),
        [
          path.resolve("scripts/pdf/extract.py"),
          "--input",
          input,
          "--out",
          out,
        ],
        { timeout: 60000, maxBuffer: 20 * 1024 * 1024 },
      );
      parsed = z
        .object({ pages: z.array(PageSchema).min(1).max(100) })
        .parse(JSON.parse(stdout));
    }
  } catch (e) {
    if (e instanceof AppError) throw e;
    const output = (e as { stdout?: string }).stdout;
    if (output?.includes("encrypted_pdf")) throw pdfError("encrypted_pdf");
    if (output?.includes("page_limit")) throw pdfError("page_limit");
    throw service
      ? new AppError(
          "pdf_unavailable",
          "The PDF service could not finish extraction.",
          502,
          true,
        )
      : pdfError("unreadable_pdf");
  }
  const pages = parsed.pages.map((p) => {
    if (p.file !== `page-${p.page}.png`)
      throw new AppError("invalid_asset", "Unexpected PDF asset.");
    const key = `${d.id}-pages/${p.file}`;
    db.prepare("INSERT OR IGNORE INTO assets VALUES(?,?,?,?,?)").run(
      randomUUID(),
      d.id,
      d.role,
      p.page,
      key,
    );
    const asset = one<{ id: string }>(
      db,
      "SELECT id FROM assets WHERE documentId=? AND page=?",
      d.id,
      p.page,
    )!;
    return {
      ...p,
      pageAssetId: asset.id,
      imagePath: path.join(storageDir(db), key),
    };
  });
  const result = { documentId, pages };
  db.prepare(
    "INSERT INTO extractionCache VALUES(?,'pdf-v1',?) ON CONFLICT(documentId) DO UPDATE SET version=excluded.version,contentJson=excluded.contentJson",
  ).run(documentId, JSON.stringify(result));
  return result;
}

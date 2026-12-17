import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { AppError } from "../../server/errors";

export const PageSchema = z.object({
  page: z.number().int().positive(),
  width: z.number().positive(),
  height: z.number().positive(),
  text: z.string(),
  textBlocks: z.array(
    z.object({ bbox: z.array(z.number()), text: z.string() }),
  ),
  file: z.string(),
});

export function pdfError(code: string) {
  if (code === "encrypted_pdf")
    return new AppError(
      "encrypted_pdf",
      "This PDF is password protected. Upload an unlocked copy.",
    );
  if (code === "page_limit")
    return new AppError(
      "page_limit",
      "PDFs must have between 1 and 100 pages.",
      413,
    );
  return new AppError(
    "pdf_failed",
    "Could not read this PDF. Check the PDF and Python setup.",
  );
}

// Each record carries one image. Only the metadata is retained in SQLite.
export async function extractBoundPdf(
  base: string,
  input: string,
  out: string,
) {
  const response = await fetch(new URL("extract", base), {
    method: "POST",
    headers: { "Content-Type": "application/pdf" },
    body: await readFile(input),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(60_000),
  });
  if (response.status === 413)
    throw new AppError(
      "too_large",
      "This PDF exceeds the hosted request limit.",
      413,
    );
  if (!response.ok || !response.body)
    throw new AppError(
      "pdf_unavailable",
      "The PDF service is unavailable.",
      502,
      true,
    );
  const pages: z.infer<typeof PageSchema>[] = [];
  let pending = "",
    complete = false;
  for await (const chunk of response.body.pipeThrough(
    new TextDecoderStream(),
  )) {
    pending += chunk;
    let end;
    while ((end = pending.indexOf("\n")) !== -1) {
      const record = JSON.parse(pending.slice(0, end));
      pending = pending.slice(end + 1);
      if (complete) throw pdfError("invalid_response");
      if (record.error) throw pdfError(record.error);
      if (record.complete === pages.length && pages.length) {
        complete = true;
        continue;
      }
      const page = PageSchema.parse(record);
      if (
        page.page !== pages.length + 1 ||
        page.page > 100 ||
        page.file !== `page-${page.page}.png` ||
        typeof record.png !== "string"
      )
        throw pdfError("invalid_asset");
      const png = Buffer.from(record.png, "base64");
      if (!png.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")))
        throw pdfError("invalid_asset");
      await writeFile(path.join(out, page.file), png);
      pages.push(page);
    }
  }
  if (!complete || pending) throw pdfError("incomplete");
  return { pages };
}

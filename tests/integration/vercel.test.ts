import { afterEach, expect, test, vi } from "vitest";
import { readFile, mkdtemp, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { accessDenied, checkOrigin } from "../../src/server/access";
import { handleRequest } from "../../src/server/router";
import { extractBoundPdf } from "../../src/features/ingestion/pdf-service";
import { withLibrary } from "../../src/server/hosted-library";
import { createModule } from "../../src/features/library/service";

const blobs = new Map<string, { data: Buffer; etag: string }>();
vi.mock("@vercel/blob", async (importOriginal) => {
  const { BlobPreconditionFailedError } =
    await importOriginal<typeof import("@vercel/blob")>();
  return {
    BlobPreconditionFailedError,
    get: async (key: string, options: object) => {
      expect(options).toMatchObject({ access: "private", useCache: false });
      const item = blobs.get(key);
      return item
        ? {
            statusCode: 200,
            blob: { etag: item.etag },
            stream: new Response(new Uint8Array(item.data)).body,
          }
        : null;
    },
    put: async (
      key: string,
      data: Buffer,
      options: { access: string; ifMatch?: string },
    ) => {
      expect(options.access).toBe("private");
      if (blobs.get(key)?.etag !== options.ifMatch)
        throw new BlobPreconditionFailedError();
      const etag = crypto.randomUUID();
      blobs.set(key, { data, etag });
      return { etag };
    },
  };
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  blobs.clear();
});

const base = "https://library.example";
const auth = {
  authorization: "Basic " + Buffer.from("gimmea:testing").toString("base64"),
  origin: base,
};
function production() {
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("GIMMEA_PASSWORD", "testing");
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "mock");
  vi.stubEnv("ANTHROPIC_API_KEY", "");
}

test("private library fails closed and rejects cross-origin changes", async () => {
  production();
  const req = new Request(base);
  expect(accessDenied(req)?.status).toBe(401);
  expect(
    (
      await handleRequest(
        new Request(base + "/api/library", {
          headers: { ...auth, origin: "https://other.example" },
        }),
      )
    ).status,
  ).toBe(403);
  vi.stubEnv("GIMMEA_PASSWORD", "");
  expect(accessDenied(req)?.status).toBe(503);
});

test("vercel dev accepts its forwarded loopback port only", () => {
  vi.stubEnv("VERCEL_ENV", "development");
  const req = (host: string) =>
    new Request("http://localhost:3210/api/modules", {
      headers: {
        host: "[::1]:3210",
        "x-forwarded-host": host,
        origin: "http://" + host,
      },
    });
  expect(() => checkOrigin(req("127.0.0.1:3254"))).not.toThrow();
  expect(() => checkOrigin(req("other.example"))).toThrow();
});

test("independent function calls recover the library and reject a stale write", async () => {
  production();
  const modules = base + "/api/modules";
  const created = await handleRequest(
    new Request(modules, {
      method: "POST",
      headers: auth,
      body: JSON.stringify({ code: "CS2100", title: "First" }),
    }),
  );
  expect(created.status).toBe(201);
  await expect(
    withLibrary(async (db) => {
      createModule(db, { code: "STALE", title: "Stale" });
      await withLibrary(async (fresh) =>
        createModule(fresh, { code: "NEW", title: "New" }),
      );
    }),
  ).rejects.toMatchObject({ code: "write_conflict" });
  const res = await handleRequest(new Request(modules, { headers: auth }));
  expect(
    (await res.json()).map((m: { code: string }) => m.code).sort(),
  ).toEqual(["CS2100", "NEW"]);
});

test("service extraction preserves the URL prefix, writes only PNGs and requires a complete stream", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "bound-pdf-"));
  try {
    const input = path.join(dir, "source.pdf");
    await writeFile(input, "%PDF-test");
    const page = {
      page: 1,
      width: 100,
      height: 100,
      text: "test",
      textBlocks: [],
      file: "page-1.png",
      png: "iVBORw0KGgo=",
    };
    const line = JSON.stringify(page) + "\n";
    const send = vi
      .fn()
      .mockResolvedValueOnce(new Response(line + '{"complete":1}\n'))
      .mockResolvedValueOnce(new Response(line))
      .mockResolvedValueOnce(new Response('{"error":"encrypted_pdf"}\n'))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ...page, file: "../bad.png" }) + "\n"),
      );
    vi.stubGlobal("fetch", send);
    const extract = () =>
      extractBoundPdf("https://internal.example/service/", input, dir);
    const result = await extract();
    expect(send.mock.calls[0][0].href).toBe(
      "https://internal.example/service/extract",
    );
    expect(send.mock.calls[0][1].body.toString()).toBe("%PDF-test");
    expect(result.pages[0]).not.toHaveProperty("png");
    expect((await readFile(path.join(dir, page.file))).toString("base64")).toBe(
      page.png,
    );
    await expect(extract()).rejects.toMatchObject({ code: "pdf_failed" });
    await expect(extract()).rejects.toMatchObject({ code: "encrypted_pdf" });
    await expect(extract()).rejects.toMatchObject({ code: "pdf_failed" });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

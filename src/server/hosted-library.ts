import { BlobPreconditionFailedError, get, put } from "@vercel/blob";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { gzipSync, gunzipSync } from "node:zlib";
import { hosted } from "./access";
import { openDb, type AppDb } from "./db/client";
import { all, one } from "./db/queries";
import { AppError } from "./errors";

const privateRead = { access: "private", useCache: false } as const;
const prefix = () =>
  `gimmea/${process.env.GIMMEA_LIBRARY || process.env.VERCEL_ENV}`;
const snapshot = () => `${prefix()}/library.sqlite.gz`;
const fileKey = (key: string) => `${prefix()}/files/${key}`;

// A function instance's filesystem is only scratch space. Fetch a source or image
// after the caller has checked access to it, never from a user-supplied URL.
export async function materialize(db: AppDb, key: string) {
  const file = path.join(path.dirname(db.name), "files", key);
  if (hosted() && !existsSync(file)) {
    const blob = await get(fileKey(key), privateRead);
    if (blob?.statusCode !== 200)
      throw new AppError(
        "missing_file",
        "Could not retrieve the saved file.",
        503,
        true,
      );
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, blob.stream);
  }
  return file;
}

function state(db: AppDb) {
  return one<{ changes: number; documents: number; assets: number }>(
    db,
    `SELECT total_changes() AS changes,
      (SELECT coalesce(max(rowid),0) FROM documents) AS documents,
      (SELECT coalesce(max(rowid),0) FROM assets) AS assets`,
  )!;
}

// The private library is small and single-user. Save a consistent SQLite snapshot
// after mutations only. An ETag conflict must never overwrite a newer draft.
export async function withLibrary<T>(
  work: (db: AppDb, save: () => Promise<void>) => Promise<T>,
) {
  if (!process.env.BLOB_READ_WRITE_TOKEN)
    throw new AppError(
      "missing_store",
      "Connect a private Blob store to this deployment.",
      503,
    );
  const dir = await mkdtemp(path.join(tmpdir(), "gimmea-"));
  const file = path.join(dir, "library.sqlite");
  let connection: AppDb | undefined;
  try {
    const source = await get(snapshot(), privateRead);
    let etag = source?.blob.etag;
    if (source) {
      if (source.statusCode !== 200)
        throw new Error("Invalid snapshot response");
      await writeFile(
        file,
        gunzipSync(await new Response(source.stream).bytes()),
      );
    }
    const db = openDb(file);
    connection = db;
    let before = state(db);
    async function save() {
      const current = state(db);
      if (before.changes === current.changes) return;
      const files = all<{ storageKey: string }>(
        db,
        "SELECT storageKey FROM documents WHERE rowid>? UNION ALL SELECT storageKey FROM assets WHERE rowid>?",
        before.documents,
        before.assets,
      );
      for (const { storageKey } of files) {
        await put(
          fileKey(storageKey),
          await readFile(path.join(dir, "files", storageKey)),
          { access: "private", allowOverwrite: true, addRandomSuffix: false },
        );
      }
      db.pragma("wal_checkpoint(TRUNCATE)");
      try {
        const saved = await put(snapshot(), gzipSync(await readFile(file)), {
          access: "private",
          addRandomSuffix: false,
          ...(etag
            ? { ifMatch: etag, allowOverwrite: true }
            : { allowOverwrite: false }),
        });
        etag = saved.etag;
        before = current;
      } catch (e) {
        if (
          e instanceof BlobPreconditionFailedError ||
          (!etag && e instanceof Error && /already exists/i.test(e.message))
        )
          throw new AppError(
            "write_conflict",
            "Your library changed. Reload and try again.",
            409,
            true,
          );
        throw e;
      }
    }
    const result = await work(db, save);
    await save();
    return result;
  } finally {
    connection?.close();
    await rm(dir, { recursive: true, force: true });
  }
}

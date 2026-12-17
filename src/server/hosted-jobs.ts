import { AnthropicGateway } from "./ai/anthropic";
import { AppError } from "./errors";
import { aiConfigured } from "./config";
import { type AppDb } from "./db/client";
import { all, one } from "./db/queries";
import { materialize, withLibrary } from "./hosted-library";
import { claimJob, failJob } from "../features/jobs/service";
import { runNextJob } from "../worker/runner";

export function busy(db: AppDb) {
  return !!one(
    db,
    "SELECT 1 FROM jobs WHERE status='running' AND leaseUntil>?",
    Date.now(),
  );
}

export function workDue(db: AppDb) {
  return (
    aiConfigured() &&
    !busy(db) &&
    !!one(
      db,
      "SELECT 1 FROM jobs WHERE (status='queued' AND availableAt<=?) OR (status='running' AND leaseUntil<=?)",
      Date.now(),
      Date.now(),
    )
  );
}

// Called via Next.js after(). Persist the claim before any paid model request.
// A subsequent request can resume the queue if this function times out.
export async function runHostedJob() {
  await withLibrary(async (db, save) => {
    if (!workDue(db)) return;
    const job = claimJob(db);
    if (!job) return;
    if (job.attempts > 3) {
      failJob(
        db,
        job,
        new AppError(
          "job_timeout",
          "This job exceeded the hosted time limit. Try a smaller paper.",
          504,
        ),
      );
      return;
    }
    db.prepare("UPDATE jobs SET leaseUntil=? WHERE id=?").run(
      Date.now() + 310_000,
      job.id,
    );
    await save();
    const payload = JSON.parse(job.payload);
    const files = all<{ storageKey: string }>(
      db,
      `
      WITH paper AS (SELECT * FROM papers WHERE id=COALESCE(?, (
        SELECT s.paperId FROM sessions s JOIN attempts a ON s.id=a.sessionId WHERE a.id=?))),
      docs AS (SELECT questionDocumentId AS id FROM paper UNION SELECT solutionDocumentId FROM paper)
      SELECT storageKey FROM documents WHERE id IN docs UNION ALL
      SELECT storageKey FROM assets WHERE documentId IN docs`,
      payload.paperId ?? null,
      payload.attemptId ?? null,
    );
    try {
      for (const file of files) await materialize(db, file.storageKey);
    } catch (e) {
      failJob(db, job, e);
      return;
    }
    await runNextJob(db, new AnthropicGateway(), job);
  });
}

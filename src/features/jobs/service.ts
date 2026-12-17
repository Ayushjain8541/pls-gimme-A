import { hosted } from "../../server/access";
import { aiConfigured } from "../../server/config";
import { randomUUID } from "node:crypto";
import type { AppDb } from "../../server/db/client";
import { one } from "../../server/db/queries";
import { AppError, requireValue } from "../../server/errors";
export type Job = {
  id: string;
  kind: "ingest" | "evaluate" | "followup";
  dedupeKey: string;
  status: string;
  stage: string;
  payload: string;
  checkpoint: string | null;
  attempts: number;
  availableAt: number;
  leaseToken: string | null;
  leaseUntil: number | null;
  errorCode: string | null;
  errorMessage: string | null;
};
export function enqueueJob(
  db: AppDb,
  kind: Job["kind"],
  key: string,
  payload: unknown,
): Job {
  if (hosted() && !aiConfigured())
    throw new AppError(
      "ai_setup_required",
      "Claude is not configured on this deployment. Import a prepared JSON paper to practise without AI.",
      503,
    );
  db.prepare(
    "INSERT OR IGNORE INTO jobs(id,kind,dedupeKey,status,stage,payload,availableAt,createdAt) VALUES(?,?,?,?,?,?,?,?)",
  ).run(
    randomUUID(),
    kind,
    key,
    "queued",
    "Queued",
    JSON.stringify(payload),
    0,
    new Date().toISOString(),
  );
  return requireValue(
    one<Job>(db, "SELECT * FROM jobs WHERE dedupeKey=?", key),
  );
}
export function claimJob(db: AppDb, now = Date.now()): Job | null {
  return db
    .transaction(() => {
      const job = one<Job>(
        db,
        `SELECT * FROM jobs WHERE (status='queued' AND availableAt<=?) OR (status='running' AND leaseUntil<?) ORDER BY createdAt,id LIMIT 1`,
        now,
        now,
      );
      if (!job) return null;
      const token = randomUUID();
      db.prepare(
        "UPDATE jobs SET status='running',leaseToken=?,leaseUntil=?,attempts=attempts+1,errorCode=NULL,errorMessage=NULL WHERE id=?",
      ).run(token, now + 90000, job.id);
      return requireValue(
        one<Job>(db, "SELECT * FROM jobs WHERE id=?", job.id),
      );
    })
    .immediate();
}
export function assertLease(db: AppDb, job: Job) {
  const current = one<Job>(db, "SELECT * FROM jobs WHERE id=?", job.id);
  if (
    !current ||
    current.status !== "running" ||
    current.leaseToken !== job.leaseToken ||
    current.leaseUntil === null ||
    current.leaseUntil <= Date.now()
  )
    throw new AppError(
      "stale_job",
      "This job was resumed by another worker.",
      409,
    );
}
export function finishJob(db: AppDb, job: Job, write: () => void) {
  return db.transaction(() => {
    assertLease(db, job);
    write();
    db.prepare(
      "UPDATE jobs SET status='succeeded',stage='Done',leaseToken=NULL,leaseUntil=NULL WHERE id=? AND leaseToken=?",
    ).run(job.id, job.leaseToken);
  })();
}
export function jobStage(
  db: AppDb,
  job: Job,
  stage: string,
  checkpoint?: unknown,
) {
  assertLease(db, job);
  db.prepare(
    "UPDATE jobs SET stage=?,checkpoint=COALESCE(?,checkpoint) WHERE id=? AND leaseToken=?",
  ).run(
    stage,
    checkpoint ? JSON.stringify(checkpoint) : null,
    job.id,
    job.leaseToken,
  );
}
export function failJob(db: AppDb, job: Job, error: unknown) {
  db.transaction(() => {
    assertLease(db, job);
    const typed =
      error instanceof AppError
        ? error
        : new AppError(
            "processing_failed",
            "Processing failed. Retry, or check the worker setup.",
            500,
            true,
          );
    const again = typed.retryable && job.attempts <= 3;
    const delay = [2000, 10000, 30000][Math.max(0, job.attempts - 1)] || 30000;
    db.prepare(
      "UPDATE jobs SET status=?,stage=?,errorCode=?,errorMessage=?,availableAt=?,leaseToken=NULL,leaseUntil=NULL WHERE id=?",
    ).run(
      again ? "queued" : "failed",
      again ? "Retrying" : "Needs attention",
      typed.code,
      typed.message,
      Date.now() + delay,
      job.id,
    );
    const p = JSON.parse(job.payload);
    if (!again) {
      if (job.kind === "ingest")
        db.prepare(
          "UPDATE papers SET state=CASE WHEN activeRevisionId IS NULL THEN 'failed' ELSE 'ready' END WHERE id=?",
        ).run(p.paperId);
      if (job.kind === "evaluate")
        db.prepare("UPDATE attempts SET status='failed' WHERE id=?").run(
          p.attemptId,
        );
      if (job.kind === "followup")
        db.prepare("UPDATE messages SET status='failed' WHERE id=?").run(
          p.messageId,
        );
    }
  })();
}
export function retryJob(db: AppDb, id: string) {
  const j = requireValue(one<Job>(db, "SELECT * FROM jobs WHERE id=?", id));
  if (j.status !== "failed")
    throw new AppError("conflict", "Only failed jobs can be retried.", 409);
  db.prepare(
    "UPDATE jobs SET status='queued',stage='Queued',attempts=0,availableAt=0 WHERE id=?",
  ).run(id);
  const p = JSON.parse(j.payload);
  if (j.kind === "ingest")
    db.prepare("UPDATE papers SET state='queued' WHERE id=?").run(p.paperId);
  if (j.kind === "evaluate")
    db.prepare("UPDATE attempts SET status='pending' WHERE id=?").run(
      p.attemptId,
    );
  return { jobId: id };
}

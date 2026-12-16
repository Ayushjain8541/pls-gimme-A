import type { AppDb } from "../../server/db/client";
import { all, one } from "../../server/db/queries";
import { listModules } from "./service";
import { getRevision } from "../review/repository";
import { computeProgress } from "../../domain/practice";

export function libraryIndex(db: AppDb) {
  const modules = listModules(db);
  const papers = all<{
    id: string;
    moduleId: string;
    title: string;
    code: string;
    state: string;
  }>(
    db,
    `SELECT p.id, p.moduleId, p.title, m.code, p.state
     FROM papers p JOIN modules m ON m.id=p.moduleId
     WHERE p.ownerId='local' AND m.ownerId='local' ORDER BY p.rowid DESC`,
  );
  // Only the newest attempt for each question in the latest sitting counts.
  // Keep answer keys, responses and uploaded documents out of the library payload.
  const mistakes = all<{
    paperId: string;
    questionId: string;
    number: string;
    provisional: number;
    disputed: number;
  }>(
    db,
    `WITH recent AS (
      SELECT MAX(rowid) AS sid FROM sessions GROUP BY paperId
    ), latest AS (
      SELECT MAX(a.rowid) AS aid FROM attempts a
      JOIN sessions s ON a.sessionId=s.id JOIN recent ON recent.sid=s.rowid
      GROUP BY a.sessionId, a.questionId
    )
    SELECT p.id AS paperId, a.questionId, json_extract(q.value,'$.number') AS number,
      json_extract(a.feedbackJson,'$.provisional') AS provisional, a.disputed
    FROM latest JOIN attempts a ON a.rowid=latest.aid
    JOIN sessions s ON s.id=a.sessionId
    JOIN sessionItems i ON i.sessionId=s.id AND i.questionId=a.questionId
    JOIN papers p ON p.id=s.paperId
    JOIN revisions r ON r.id=s.revisionId
    JOIN json_each(r.contentJson,'$.questions') q ON json_extract(q.value,'$.id')=a.questionId
    WHERE p.ownerId='local' AND p.state='ready' AND i.excluded=0
      AND json_extract(a.feedbackJson,'$.verdict') IN ('incorrect','partly_correct')
      AND json_extract(a.feedbackJson,'$.assessmentMode') IS NOT 'self_review'
    ORDER BY a.rowid DESC`,
  );
  return { modules, papers, mistakes };
}

export function resumePaper(db: AppDb, preferred: string | null) {
  // A saved session stays on its original revision, even after a paper is corrected.
  const paper = one<{
    id: string;
    title: string;
    code: string;
    moduleTitle: string;
    sessionId: string | null;
    revisionId: string;
    position: number;
  }>(
    db,
    `SELECT p.id,p.title,m.code,m.title AS moduleTitle,s.id AS sessionId,
       COALESCE(s.revisionId,p.activeRevisionId) AS revisionId, COALESCE(s.position,0) AS position
     FROM papers p JOIN modules m ON m.id=p.moduleId
     LEFT JOIN sessions s ON s.rowid=(SELECT MAX(rowid) FROM sessions WHERE paperId=p.id)
     WHERE p.ownerId='local' AND m.ownerId='local' AND p.state='ready' AND p.activeRevisionId IS NOT NULL
     ORDER BY (p.id=? AND s.id IS NOT NULL) DESC,s.rowid DESC,p.rowid DESC LIMIT 1`,
    preferred,
  );
  if (!paper) return null;
  const questions = getRevision(db, paper.revisionId).content.questions;
  const items = all<{
    questionId: string;
    excluded: number;
    skipReason: string | null;
    status: string | null;
    mode: string | null;
  }>(
    db,
    `SELECT i.questionId,i.excluded,i.skipReason,a.status,json_extract(a.feedbackJson,'$.assessmentMode') AS mode
     FROM sessionItems i LEFT JOIN attempts a ON a.rowid=(
       SELECT MAX(rowid) FROM attempts WHERE sessionId=i.sessionId AND questionId=i.questionId)
     WHERE i.sessionId=?`,
    paper.sessionId,
  );
  const byId = new Map(items.map((i) => [i.questionId, i]));
  const steps = questions.map((q) => {
    const item = byId.get(q.id);
    return {
      questionId: q.id,
      number: q.number,
      excluded: !!item?.excluded || q.kind === "unsupported",
      submitted: !!item?.status,
      skipped: !!item?.skipReason,
      assessed: item?.status === "succeeded" || item?.mode === "self_review",
    };
  });
  const start = Math.max(0, Math.min(paper.position - 2, steps.length - 6));
  return {
    ...paper,
    progress: computeProgress(steps),
    number: steps[paper.position].number,
    steps: steps
      .slice(start, start + 6)
      .map((step, i) => ({ ...step, current: start + i === paper.position })),
  };
}

import { expect, test } from "vitest";
import { readyPaper } from "../fixtures/ready-paper";
import { libraryIndex, resumePaper } from "../../src/features/library/overview";
import {
  startSession,
  getSession,
  setFold,
  saveItem,
  submitAttempt,
} from "../../src/features/practice/service";

test("the library follows the latest sitting without exposing content or deleting earlier attempts", async () => {
  const { db, paper } = await readyPaper();
  try {
    const before = resumePaper(db, null);
    expect(before?.sessionId).toBeNull();
    expect(JSON.stringify(before)).not.toMatch(
      /correctOptionIds|explanation|prompt|response|draft|unsigned maximum/,
    );
    const s = startSession(db, paper.id);
    const first = submitAttempt(db, s.id, {
      requestId: "wrong",
      questionId: "q1",
      response: { kind: "selection", optionIds: ["B"] },
    });
    expect(libraryIndex(db).mistakes).toMatchObject([
      { paperId: paper.id, questionId: "q1" },
    ]);
    expect(JSON.stringify(libraryIndex(db))).not.toMatch(
      /correctOptionIds|explanation|prompt|response|draft|unsigned maximum/,
    );
    saveItem(db, s.id, "q2", { position: 1, expectedDraftVersion: 0 });
    const active = getSession(db, s.id);
    expect(resumePaper(db, "missing")).toMatchObject({
      sessionId: s.id,
      number: active.questions[1].number,
      progress: active.progress,
    });
    setFold(db, s.id, "q1", { folded: true });
    expect(libraryIndex(db).notes).toMatchObject([
      { questionId: "q1", folded: 1, writing: 0 },
    ]);
    expect(getSession(db, s.id).progress).toEqual(active.progress);
    const next = startSession(db, paper.id, true);
    expect(libraryIndex(db).mistakes).toEqual([]);
    expect(getSession(db, next.id).questions[0].folded).toBe(true);
    setFold(db, next.id, "q1", { folded: false });
    expect(libraryIndex(db).notes).toEqual([]);
    expect(resumePaper(db, paper.id)?.sessionId).toBe(next.id);
    expect(getSession(db, s.id).questions[0].attempt?.id).toBe(first.id);
  } finally {
    db.close();
  }
});

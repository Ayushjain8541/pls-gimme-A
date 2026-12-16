"use client";
import { useEffect, useState } from "react";
import { ArrowRight, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useLibrary } from "@/components/AppShell";
import { grain, settle, usePaperTurn } from "@/components/folio/motion";
import type { getSummary } from "./summary";

const stampDelay = settle.duration * 2.25;
const contactTime = stampDelay + settle.duration * 0.3;

function impression(delay = 0) {
  if (!window.AudioContext) return;
  const ctx = new AudioContext();
  const buffer = ctx.createBuffer(
    1,
    Math.floor(ctx.sampleRate * 0.13),
    ctx.sampleRate,
  );
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    const t = i / ctx.sampleRate;
    samples[i] =
      0.09 * Math.exp(-41 * t) * Math.sin(2 * Math.PI * t * (118 - 295 * t)) +
      0.07 * (Math.random() - 0.5) * Math.exp(-68 * t);
  }
  const hit = ctx.createBufferSource();
  hit.buffer = buffer;
  hit.connect(ctx.destination);
  hit.onended = () => void ctx.close();
  hit.start(ctx.currentTime + delay);
}
export function Stamp({ sessionId }: { sessionId: string }) {
  return (
    <span
      className="stamp-angle"
      style={{ transform: `rotate(${-13 + grain(sessionId) * 8}deg)` }}
    >
      <span className="ink-stamp">Completed</span>
    </span>
  );
}
export function Receipt({
  summary: s,
}: {
  summary: ReturnType<typeof getSummary>;
}) {
  const { data } = useLibrary();
  const { follow } = usePaperTurn();
  const reduce = useReducedMotion();
  const complete = s.progress.state === "completed";
  const course = data?.modules.find((m) => m.id === s.moduleId);
  const storageKey = "folio.stamp." + s.sessionId;
  const [replay, setReplay] = useState(() => {
      if (!complete || reduce) return 0;
      try {
        return sessionStorage.getItem(storageKey) ? 0 : 1;
      } catch {
        return 1;
      }
    }),
    [sound, setSound] = useState(false);

  const graded = s.results.filter(
    (r) =>
      r.assessmentMode !== "self_review" && r.verdict !== "unable_to_assess",
  );
  const mistakes = graded.filter((r) => r.verdict !== "correct").length;
  const marks = graded.filter((r) => !r.provisional && r.score);
  const total = marks.reduce((n, r) => n + r.score!.possible, 0);
  const earned = marks.reduce((n, r) => n + r.score!.earned, 0);
  const pending = s.pending && !complete;
  const correct = graded.length - mistakes;
  const [numerator, denominator, caption] = total
    ? [+earned.toFixed(2), +total.toFixed(2), "Official marks only"]
    : graded.length
      ? [
          correct,
          graded.length,
          graded.some((r) => r.provisional)
            ? "Correct · provisional"
            : "Correct answers",
        ]
      : [s.progress.submitted, s.progress.included, "Questions answered"];
  useEffect(() => {
    if (complete) {
      try {
        sessionStorage.setItem(storageKey, "yes");
      } catch {
        /* Storage may be disabled. */
      }
    }
  }, [complete, storageKey]);
  const animate = !!replay && !reduce;
  return (
    <section
      className="result-stack"
      data-module={s.moduleId}
      data-current-paper={s.paperId}
    >
      <div key={replay} className={"result-page" + (animate ? " signing" : "")}>
        <div className="result-line">
          <b>{course?.code}</b>
          <span>{course?.title}</span>
        </div>
        <h1>
          {complete
            ? "Paper completed"
            : !s.progress.included
              ? "No supported questions"
              : pending
                ? "Feedback pending"
                : "Progress so far"}
        </h1>
        <p className="result-name">{s.title}</p>
        <div className="result-centre">
          <div className="ink-total">
            <div>
              <strong>
                {numerator} / {denominator}
              </strong>
              <svg
                viewBox="0 0 180 88"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  d="M146 14 C92 -7 6 15 6 48 C6 88 167 96 174 40 C178 3 106 3 54 18"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  pathLength="1"
                />
              </svg>
            </div>
            <span>{caption}</span>
          </div>
          {complete && (
            <motion.div
              className="impact"
              initial={
                animate
                  ? { opacity: 0, transform: "scale(1.65) translateY(-14px)" }
                  : false
              }
              animate={{ opacity: 1, transform: "scale(1) translateY(0px)" }}
              transition={{ ...settle, delay: animate ? stampDelay : 0 }}
            >
              <Stamp sessionId={s.sessionId} />
            </motion.div>
          )}
        </div>
        <div className="result-details">
          <div>
            <b>
              {s.progress.submitted} / {s.progress.included}
            </b>{" "}
            answered
          </div>
          {!!total && (
            <div>
              <b>
                {correct} / {graded.length}
              </b>{" "}
              correct on graded questions
            </div>
          )}
          {graded.length === 0 && <div>No graded questions</div>}
          <div>
            <b>{mistakes}</b> {mistakes === 1 ? "mistake" : "mistakes"}
          </div>
          <div>
            <b>{s.folded.length}</b> folded
          </div>
        </div>
        <div className="result-actions">
          <Link
            className="button primary"
            href={`/modules/${s.moduleId}`}
            onClick={(e) =>
              follow(e, ".result-stack", `[data-paper="${s.paperId}"]`)
            }
          >
            Back to module
            <ArrowRight size={14} />
          </Link>
          <Link
            className="button ghost"
            href={`/papers/${s.paperId}/practice`}
            onClick={(e) => follow(e, ".result-stack", ".exam")}
          >
            Revisit questions
          </Link>
          {complete && (
            <div className="stamp-tools">
              <button
                className="icon-button"
                aria-label="Replay stamp"
                title="Replay stamp"
                onClick={() => {
                  if (sound) impression(reduce ? 0 : contactTime);
                  setReplay((n) => n + 1);
                }}
              >
                <RotateCcw size={16} />
              </button>
              <button
                className="icon-button"
                title="Stamp sound"
                aria-pressed={sound}
                aria-label="Stamp sound"
                onClick={() => {
                  if (!sound) impression();
                  setSound(!sound);
                }}
              >
                {sound ? <Volume2 size={16} /> : <VolumeX size={16} />}
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

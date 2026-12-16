"use client";
import { Drawer } from "@base-ui/react/drawer";
import { ArrowUpRight, Check, Flag, List, StickyNote, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { getSession } from "./service";

import { PenMark } from "./ink";
import { useLibrary } from "@/components/AppShell";

type Props = {
  session: ReturnType<typeof getSession>;
  position: number;
  disabled: boolean;
  response: import("@/domain/practice").StudentResponse;
  onSelect: (position: number) => void;
  onSummary: () => void;
  onFolds?: () => void;
};
function Sheet({
  session,
  position,
  disabled,
  response,
  onSelect,
  onSummary,
  onFolds,
}: Props) {
  const { show } = useLibrary();
  const folded = session.questions.filter((q) => q.folded).length;
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = list.current,
      active = element?.querySelector<HTMLElement>('[aria-current="step"]');
    if (element && active)
      element.scrollTop = active.offsetTop - element.clientHeight / 2;
  }, [position]);
  return (
    <>
      <p>
        {session.progress.submitted} of {session.progress.included} answered
      </p>
      <div className="answer-list" ref={list}>
        {session.questions.map((q, i) => {
          const f = q.attempt?.feedback,
            value =
              i === position ? response : (q.draft ?? q.attempt?.response);
          const selected = value?.kind === "selection" ? value.optionIds : [];
          const status = q.excluded
            ? "Excluded"
            : f?.assessmentMode === "self_review"
              ? "Self-review"
              : f
                ? (f.provisional ? "Provisional, " : "") +
                  f.verdict.replaceAll("_", " ")
                : (q.attempt?.status ??
                  (q.draft
                    ? "Draft"
                    : q.skipReason
                      ? "Skipped"
                      : "Unanswered"));
          const bubbles =
            q.options.length > 0 &&
            q.options.length <= 5 &&
            q.options.every((o) => o.id.length <= 2) &&
            q.number.length < 9;
          return (
            <button
              key={q.id}
              disabled={disabled}
              aria-label={`Go to question ${q.number}`}
              title={status + (q.folded ? " · Folded" : "")}
              data-folded={q.folded || undefined}
              aria-current={i === position ? "step" : undefined}
              onClick={() => onSelect(i)}
            >
              <span>{q.number}</span>
              {q.excluded ? (
                <small>Excluded</small>
              ) : bubbles ? (
                q.options.map((o) => (
                  <i
                    className={selected.includes(o.id) ? "filled" : ""}
                    key={o.id}
                  >
                    {o.id}
                  </i>
                ))
              ) : (
                <small>{q.kind === "written" ? "Written" : "Selection"}</small>
              )}
              <span>
                {q.excluded ? null : f?.assessmentMode === "self_review" ? (
                  <Check />
                ) : f?.verdict === "incorrect" || f?.verdict === "correct" ? (
                  <PenMark
                    seed={q.attempt!.id}
                    correct={f.verdict === "correct"}
                  />
                ) : q.attempt ? (
                  <small>
                    {f?.verdict === "partly_correct"
                      ? "½"
                      : q.attempt.status === "pending"
                        ? "…"
                        : "?"}
                  </small>
                ) : q.skipReason ? (
                  <Flag />
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
      {folded > 0 && (
        <button
          className="shelf-folds"
          onClick={() => {
            onFolds?.();
            show("folds");
          }}
        >
          <StickyNote size={16} />
          {folded} folded {folded === 1 ? "corner" : "corners"}
        </button>
      )}
      <button className="sheet-summary" onClick={onSummary} disabled={disabled}>
        Paper summary <ArrowUpRight size={16} />
      </button>
    </>
  );
}
export function AnswerSheet(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <aside className="answer-sheet">
        <h2>Answer sheet</h2>
        <Sheet {...props} />
      </aside>
      <Drawer.Root open={open} onOpenChange={setOpen} swipeDirection="right">
        <Drawer.Trigger className="sheet-open">
          <List size={17} /> Answer sheet · {props.position + 1} /{" "}
          {props.session.questions.length}
        </Drawer.Trigger>
        <Drawer.Portal>
          <Drawer.Backdrop className="shade" />
          <Drawer.Viewport className="answer-viewport">
            <Drawer.Popup className="answer-sheet answer-drawer">
              <Drawer.Content>
                <Drawer.Close
                  className="icon-button close"
                  aria-label="Close answer sheet"
                >
                  <X />
                </Drawer.Close>
                <Drawer.Title>Answer sheet</Drawer.Title>
                <Sheet
                  {...props}
                  onFolds={() => setOpen(false)}
                  onSelect={(i) => {
                    setOpen(false);
                    props.onSelect(i);
                  }}
                  onSummary={() => {
                    setOpen(false);
                    props.onSummary();
                  }}
                />
              </Drawer.Content>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    </>
  );
}

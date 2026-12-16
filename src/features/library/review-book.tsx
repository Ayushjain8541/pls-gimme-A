"use client";
import Link from "next/link";
import { Tabs } from "@base-ui/react/tabs";
import { ArrowUpRight, BookOpen, Pencil, StickyNote } from "lucide-react";
import type { libraryIndex } from "./overview";

export function ReviewBook({
  data,
  close,
  folds,
}: {
  data: ReturnType<typeof libraryIndex>;
  close: () => void;
  folds: boolean;
}) {
  const papers = new Map(data.papers.map((p) => [p.id, p]));
  const sections = [
    {
      label: "Mistakes",
      Icon: BookOpen,
      items: data.mistakes,
      empty: "No mistakes to review.",
      hint: "Incorrect and partly correct answers from your latest attempts.",
    },
    {
      label: "Folded",
      Icon: StickyNote,
      items: data.notes.filter((i) => i.folded),
      empty: "Fold the top-right corner of any question to keep it here.",
      hint: "Unfold the corner when you’re ready to put the question away.",
    },
    {
      label: "Drafts",
      Icon: Pencil,
      items: data.notes.filter((i) => i.writing),
      empty: "No unfinished drafts.",
      hint: "Answers you’ve saved but haven’t submitted.",
    },
  ];
  return (
    <Tabs.Root defaultValue={folds ? "Folded" : "Mistakes"}>
      <Tabs.List className="book-tabs">
        {sections.map(({ label, Icon, items }) => (
          <Tabs.Tab value={label} key={label}>
            <Icon size={14} />
            {label} <small>{items.length}</small>
          </Tabs.Tab>
        ))}
      </Tabs.List>
      {sections.map(({ label, items, empty, hint }) => (
        <Tabs.Panel key={label} value={label} className="book-list">
          <p>{items.length ? hint : empty}</p>
          {items.map((item) => {
            const paper = papers.get(item.paperId);
            if (!paper) return null;
            return (
              <Link
                key={paper.id + ":" + item.questionId}
                className="lookup"
                onClick={close}
                href={`/papers/${paper.id}/practice?question=${encodeURIComponent(item.questionId)}`}
              >
                <span>
                  {paper.code} · Question {item.number}
                  <small>
                    {paper.title}
                    {"provisional" in item && item.provisional
                      ? " · Provisional"
                      : ""}
                    {"disputed" in item && item.disputed ? " · Flagged" : ""}
                  </small>
                </span>
                <ArrowUpRight />
              </Link>
            );
          })}
        </Tabs.Panel>
      ))}
    </Tabs.Root>
  );
}

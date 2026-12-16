"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, Plus, Upload } from "lucide-react";
import { useLibrary } from "@/components/AppShell";
import { api } from "@/components/api";
import type { resumePaper } from "./overview";

type Resume = ReturnType<typeof resumePaper>;

export function Library() {
  const { data, error, show } = useLibrary();
  const [paper, setPaper] = useState<Resume>(null),
    [loading, setLoading] = useState(true),
    [failure, setFailure] = useState("");
  useEffect(() => {
    let alive = true;
    let recent = "";
    try {
      recent = localStorage.getItem("gimmeA.lastPaper") ?? "";
    } catch {
      /* Use the latest session on disk instead. */
    }
    api<{ paper: Resume }>(
      "/api/library/resume?paper=" + encodeURIComponent(recent),
    )
      .then(({ paper }) => {
        if (alive) setPaper(paper);
      })
      .catch((e) => {
        if (alive) setFailure(e.message);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);
  const counts = new Map<string, number>();
  for (const p of data?.papers ?? [])
    counts.set(p.moduleId, (counts.get(p.moduleId) ?? 0) + 1);
  return (
    <>
      <div className="ftitle">
        <h1>
          My library<span>.</span>
        </h1>
        <button onClick={() => show("create")}>
          <Plus />
          New module
        </button>
      </div>
      {error ? (
        <p role="alert" className="error">
          {error}
        </p>
      ) : !data ? (
        <p>Opening your library…</p>
      ) : (
        <div className="desktop">
          <section>
            <div className="resumehead">
              Modules ({data.modules.length})<span className="dash" />
            </div>
            <div className="folders">
              {data.modules.map((m, i) => {
                const n = counts.get(m.id) ?? 0;
                return (
                  <Link
                    key={m.id}
                    href={`/modules/${m.id}`}
                    className={"folder f" + (i % 5)}
                    title={m.code + " · " + m.title}
                  >
                    <span className="folderback" />
                    <span className="fileedge" />
                    <span className="fileedge second" />
                    <span className="tabcode">{m.code}</span>
                    <span className="flap">
                      <span>{m.title}</span>
                      <small>
                        {n} {n === 1 ? "paper" : "papers"}
                        <ArrowUpRight />
                      </small>
                    </span>
                  </Link>
                );
              })}
              {!data.modules.length && (
                <button className="folder f0" onClick={() => show("create")}>
                  <span className="folderback" />
                  <span className="flap">
                    <span>Create your first module</span>
                    <small>
                      Start a folder
                      <Plus />
                    </small>
                  </span>
                </button>
              )}
            </div>
          </section>
          {failure ? (
            <p role="alert">{failure}</p>
          ) : loading ? (
            <p>Checking progress…</p>
          ) : (
            <Cover paper={paper} hasModules={!!data.modules.length} />
          )}
        </div>
      )}
    </>
  );
}
function Cover({
  paper: p,
  hasModules,
}: {
  paper: Resume;
  hasModules: boolean;
}) {
  const { show } = useLibrary();
  const complete = p?.progress.state === "completed";
  return (
    <section className="resume">
      <div className="resumehead">
        {p?.sessionId
          ? complete
            ? "Recently completed"
            : "Continue studying"
          : p
            ? "Ready to practise"
            : "Getting started"}
        <span className="dash" />
      </div>
      <div className="sheets">
        <div className="cover">
          <svg className="clip" viewBox="0 0 45 102">
            <defs>
              <linearGradient id="metal">
                <stop stopColor="#615e54" />
                <stop offset=".26" stopColor="#f6f6f5" />
                <stop offset=".62" stopColor="#adaea8" />
                <stop offset="1" stopColor="#625e52" />
              </linearGradient>
            </defs>
            <path
              fill="none"
              stroke="url(#metal)"
              strokeLinecap="round"
              strokeWidth="4.5"
              d="M6 25V21C6-2 36-2 36 21V77C36 98 12 98 12 79V32C12 19 28 19 28 32V72"
            />
          </svg>
          {p ? (
            <>
              <div className="covermeta">
                <span>{p.code}</span>
                <span>
                  {complete
                    ? "Complete"
                    : p.sessionId
                      ? "In progress"
                      : "Ready"}
                </span>
              </div>
              <div className="covertitle">
                <h2>{p.moduleTitle}</h2>
                <p>{p.title}</p>
              </div>
              <div className="coverprogress">
                <span>Questions answered</span>
                <b>
                  {p.progress.submitted} / {p.progress.included}
                  <svg viewBox="0 0 100 53">
                    <path
                      d="M77 7C35 -2 0 15 5 34S100 52 95 22C92 5 61 2 35 10"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                  </svg>
                </b>
              </div>
              <div className="steps">
                {p.steps.map((q) => (
                  <span
                    key={q.questionId}
                    title={q.number}
                    className={[
                      q.excluded ? "excluded" : q.submitted ? "filled" : "",
                      q.current && !complete ? "focus" : "",
                    ].join(" ")}
                  >
                    {q.number}
                  </span>
                ))}
              </div>
              <div className="hand">
                {complete
                  ? "All done!"
                  : p.sessionId
                    ? "You left off here"
                    : "Ready when you are"}
              </div>
              <Link
                className="button primary"
                href={
                  complete
                    ? `/papers/${p.id}/summary?session=${p.sessionId}`
                    : `/papers/${p.id}/practice`
                }
              >
                {complete
                  ? "View results"
                  : p.sessionId
                    ? "Resume question " + p.number
                    : "Start practice"}
                <ArrowRight />
              </Link>
            </>
          ) : (
            <>
              <div className="covermeta">GimmeA</div>
              <div className="covertitle">
                <h2>{hasModules ? "Add a past paper" : "Your first paper"}</h2>
                <p>
                  {hasModules
                    ? "Import a prepared JSON file, or open a module to upload PDFs."
                    : "Create a module for your course, then import a past paper to start practising."}
                </p>
              </div>
              <div className="hand">One question at a time</div>
              <button
                className="button primary"
                onClick={() => show(hasModules ? "import" : "create")}
              >
                {hasModules ? "Choose a folder" : "Create a folder"}
                {hasModules ? <Upload /> : <Plus />}
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

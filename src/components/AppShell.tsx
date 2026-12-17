"use client";
import { ReviewBook } from "@/features/library/review-book";
import { originCover, usePaperTurn } from "./folio/motion";
import { Dialog } from "@base-ui/react/dialog";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { ArrowUpRight, Info, Plus, Search, Upload, X } from "lucide-react";
import type { libraryIndex } from "@/features/library/overview";
import { JsonImportDialog } from "@/features/json-import/components";
import { post, useApi } from "./api";

type Panel = "create" | "search" | "mistakes" | "folds" | "import" | "info";
type Index = ReturnType<typeof libraryIndex>;
const LibraryContext = createContext<{
  data: Index | null;
  error: string;
  refresh: () => Promise<void>;
  show: (panel: Panel) => void;
} | null>(null);
export function useLibrary() {
  const value = useContext(LibraryContext);
  if (!value) throw Error("Library requires AppShell");
  return value;
}
const titles = {
  create: "New module",
  search: "Search your library",
  mistakes: "Mistake book",
  folds: "Mistake book",
  import: "Import into a module",
  info: "Your practice space",
};
export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname(),
    router = useRouter();
  const { data, error, reload } = useApi<Index>("/api/library");
  const [panel, show] = useState<Panel | null>(null),
    [query, setQuery] = useState(""),
    [target, setTarget] = useState("");
  const { data: status } = useApi<{ aiConfigured: boolean; hosted: boolean }>(
    panel === "info" ? "/api/status" : null,
  );
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === "k" &&
        !document.querySelector('[role="dialog"]')
      ) {
        e.preventDefault();
        show("search");
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  const previousPath = useRef(path);
  useEffect(() => {
    if (path !== previousPath.current || panel) void reload();
    previousPath.current = path;
  }, [path, panel, reload]);
  function close() {
    show(null);
    setQuery("");
  }
  const match = (...args: string[]) =>
    args.join(" ").toLowerCase().includes(query.trim().toLowerCase());
  const modules = data?.modules.filter((m) => match(m.code, m.title)) ?? [];
  const papers = data?.papers.filter((p) => match(p.title, p.code)) ?? [];
  const { follow } = usePaperTurn();
  function home(e: React.MouseEvent<HTMLAnchorElement>) {
    const moduleId =
      document.querySelector<HTMLElement>("[data-module]")?.dataset.module;
    if (!moduleId) return;
    const id = document.querySelector<HTMLElement>("[data-current-paper]")
      ?.dataset.currentPaper;
    const cover = id && originCover() === id ? id : null;
    follow(
      e,
      ".exam,.result-stack,.module-papers",
      cover ? `[data-cover="${cover}"]` : `[data-folder="${moduleId}"]`,
    );
  }
  const book = panel === "mistakes" || panel === "folds";
  return (
    <LibraryContext.Provider value={{ data, error, refresh: reload, show }}>
      <header className="fhead">
        <div>
          <Link
            href="/"
            onClick={home}
            className="logo"
            aria-label="GimmeA home"
          >
            Gimme
            <span>
              A
              <svg viewBox="0 0 52 47" aria-hidden="true">
                <path
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  d="M37 4C18-1 -5 14 4 34 S52 42 48 17 C46 3 26 0 12 10"
                />
              </svg>
            </span>
          </Link>
          <nav aria-label="Workspace">
            <Link
              href="/"
              onClick={home}
              className={path === "/" ? "active" : ""}
            >
              Library
            </Link>
            <button onClick={() => show("mistakes")}>
              Mistake book {data && <span>{data.mistakes.length}</span>}
            </button>
          </nav>
          <div className="tools">
            <button
              className="icon-button"
              aria-label="Search library"
              title="Search library (⌘K / Ctrl+K)"
              onClick={() => show("search")}
            >
              <Search />
            </button>
            <button
              className="outline"
              aria-label="Choose module to import a paper"
              onClick={() => show("import")}
            >
              <Upload /> Import paper
            </button>
            <button
              className="icon-button info"
              aria-label="Practice information"
              onClick={() => show("info")}
            >
              <Info />
            </button>
          </div>
        </div>
      </header>
      <main className={path === "/" ? "desk" : "content"}>{children}</main>
      {panel && (
        <Dialog.Root
          open
          onOpenChange={(open) => {
            if (!open) close();
          }}
        >
          <Dialog.Portal>
            <Dialog.Backdrop className="shade" />
            <Dialog.Popup
              className={
                book ? "modal library-modal review-book" : "modal library-modal"
              }
            >
              <Dialog.Close className="icon-button close" aria-label="Close">
                <X />
              </Dialog.Close>
              <Dialog.Title>{titles[panel]}</Dialog.Title>
              {panel === "create" ? (
                <NewModule
                  complete={() => {
                    close();
                    void reload();
                    router.push("/");
                  }}
                />
              ) : panel === "info" ? (
                <>
                  <p>
                    {status?.hosted
                      ? "Your papers, answers and drafts are stored in your private Vercel library."
                      : status &&
                        "Your papers, answers and drafts are stored on this computer."}{" "}
                    Press ⌘K or Ctrl+K to find a module or paper.
                  </p>
                  <p>
                    JSON imports and reference practice work without an API key.
                    PDF conversion, written assessment and follow-up chat use
                    Claude when requested.
                  </p>
                  {status && (
                    <p>
                      {status.aiConfigured
                        ? "Claude is configured."
                        : "Claude is not configured."}
                    </p>
                  )}
                </>
              ) : error ? (
                <p role="alert">{error}</p>
              ) : !data ? (
                <p>Loading library…</p>
              ) : book ? (
                <ReviewBook
                  data={data}
                  close={close}
                  folds={panel === "folds"}
                />
              ) : panel === "search" ? (
                <>
                  <input
                    autoFocus
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Module code, title or year"
                    aria-label="Search papers and modules"
                  />
                  {modules.map((m) => (
                    <Link
                      key={m.id}
                      className="lookup"
                      href={`/modules/${m.id}`}
                      onClick={close}
                    >
                      <span>
                        {m.code}
                        <small>{m.title}</small>
                      </span>
                      <ArrowUpRight />
                    </Link>
                  ))}
                  {papers.map((p) => (
                    <Link
                      key={p.id}
                      className="lookup"
                      onClick={close}
                      href={
                        p.state === "ready"
                          ? `/papers/${p.id}/practice`
                          : `/modules/${p.moduleId}`
                      }
                    >
                      <span>
                        {p.title}
                        <small>
                          {p.code} · {p.state.replaceAll("_", " ")}
                        </small>
                      </span>
                      <ArrowUpRight />
                    </Link>
                  ))}
                  {!modules.length && !papers.length && (
                    <p>No matching modules or papers.</p>
                  )}
                </>
              ) : (
                <>
                  <p>
                    Choose a folder for your JSON paper. For AI conversion, open
                    the folder and select Upload papers.
                  </p>
                  {data.modules.map((m) => (
                    <button
                      key={m.id}
                      className="lookup"
                      onClick={() => {
                        close();
                        setTarget(m.id);
                      }}
                    >
                      <span>
                        {m.code}
                        <small>{m.title}</small>
                      </span>
                      <ArrowUpRight />
                    </button>
                  ))}
                  <button className="button" onClick={() => show("create")}>
                    <Plus />
                    New module
                  </button>
                </>
              )}
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      )}
      {target && (
        <JsonImportDialog
          moduleId={target}
          onClose={() => setTarget("")}
          onComplete={() => {
            setTarget("");
            void reload();
            router.push(`/modules/${target}`);
          }}
        />
      )}
    </LibraryContext.Provider>
  );
}
function NewModule({ complete }: { complete: () => void }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        setError("");
        try {
          await post(
            "/api/modules",
            Object.fromEntries(new FormData(event.currentTarget)),
          );
          complete();
        } catch (e) {
          setError((e as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <label>
        Module code
        <input
          autoFocus
          required
          name="code"
          placeholder="CS2100"
          maxLength={30}
        />
      </label>
      <label>
        Module name
        <input
          name="title"
          placeholder="Computer Organisation"
          maxLength={120}
        />
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="button primary wide" disabled={busy}>
        {busy ? "Creating…" : "Create module"}
      </button>
    </form>
  );
}

"use client";
import { Popover } from "@base-ui/react/popover";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Check,
  Palette,
  Files,
} from "lucide-react";
import Link from "next/link";
import {
  motion,
  animate,
  useMotionValue,
  useReducedMotion,
} from "motion/react";
import { useEffect, useRef, useState } from "react";
import { api } from "@/components/api";
import { useLibrary } from "@/components/AppShell";
import { grain, settle, usePaperTurn } from "@/components/folio/motion";
import { PenMark } from "../practice/ink";
import type { libraryIndex } from "./overview";

type Index = ReturnType<typeof libraryIndex>;
const names = ["Saffron", "Blue", "Sage", "Coral", "Lilac"];
function Colours({ folder }: { folder: Index["modules"][number] }) {
  const { refresh } = useLibrary();
  const [error, setError] = useState(""),
    [open, setOpen] = useState(false);
  async function pick(colour: number) {
    try {
      await api(`/api/modules/${folder.id}/colour`, {
        method: "PUT",
        body: JSON.stringify({ colour }),
      });
      await refresh();
      setOpen(false);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        className="colour-trigger"
        aria-label={"Folder colour for " + folder.code}
        title="Change folder colour"
      >
        <Palette size={16} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          className="colour-picker"
          side="bottom"
          sideOffset={6}
        >
          <Popover.Popup className="colour-strip">
            <Popover.Title>Folder colour</Popover.Title>
            <div>
              {names.map((name, i) => (
                <button
                  key={name}
                  className={"f" + i}
                  title={name}
                  aria-label={name}
                  aria-pressed={folder.colour === i}
                  onClick={() => void pick(i)}
                >
                  {folder.colour === i && <Check size={16} />}
                </button>
              ))}
            </div>
            {error && <p role="alert">{error}</p>}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function Folder({
  folder,
  papers,
  current,
}: {
  folder: Index["modules"][number];
  papers: Index["papers"];
  current?: string;
}) {
  const { follow } = usePaperTurn();
  const reduced = useReducedMotion();
  const host = useRef<HTMLDivElement>(null),
    toggle = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState<false | "peek" | "pinned">(false),
    [index, setIndex] = useState(0);
  const total = papers.length;
  const active = !!open && total > 0;
  const browsable = total > 3;
  const ordered = [...papers].sort(
    (a, b) => Number(b.id === current) - Number(a.id === current),
  );
  const first = total ? index % total : 0;
  const stack = Array.from(
    { length: Math.min(total, 3) },
    (_, i) => ordered[(first + i) % total],
  );
  const drag = useRef<{ x: number; y: number; id: number } | null>(null);
  const moved = useRef(false);
  const offset = useMotionValue(0);
  const wheelTime = useRef(0);
  function thumb(step: number) {
    setIndex((i) => (i + total + step) % total);
  }
  function release() {
    drag.current = null;
    if (reduced) offset.set(0);
    else animate(offset, 0, settle);
  }
  useEffect(() => {
    if (!active) return;
    function away(e: PointerEvent) {
      if (!host.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [active]);
  return (
    <div
      ref={host}
      className={`folder living f${folder.colour}`}
      data-folder={folder.id}
      data-fanned={active || undefined}
      onPointerEnter={(e) => {
        if (
          e.pointerType === "mouse" &&
          matchMedia("(hover:hover)").matches &&
          !toggle.current?.contains(e.target as Node)
        )
          setOpen((prev) => prev || "peek");
      }}
      onPointerLeave={(e) => {
        if (
          e.pointerType === "mouse" &&
          !drag.current &&
          open !== "pinned" &&
          !host.current?.querySelector(":focus-visible")
        )
          setOpen(false);
      }}
      onBlur={(e) => {
        if (
          !e.currentTarget.contains(e.relatedTarget) &&
          !e.currentTarget.matches(":hover")
        )
          setOpen(false);
      }}
      onKeyDown={(e) => {
        if (
          active &&
          browsable &&
          (e.key === "ArrowLeft" || e.key === "ArrowRight")
        ) {
          e.preventDefault();
          if ((e.target as HTMLElement).closest(".leaf"))
            toggle.current?.focus();
          thumb(e.key === "ArrowLeft" ? -1 : 1);
        }
        if (e.key === "Escape") {
          setOpen(false);
          toggle.current?.focus();
        }
      }}
    >
      <span className="folderback" />
      <span className="tabcode">{folder.code}</span>
      {Array.from({ length: Math.min(6, total) }, (_, i) => (
        <span
          key={i}
          className="stock-edge"
          style={{
            transform: `translateY(${-i * 1.65}px) rotate(${(grain(folder.id + i) - 0.5) * 5}deg)`,
          }}
        />
      ))}
      <Link
        className="folder-link"
        aria-label={folder.code + " · " + folder.title}
        href={`/modules/${folder.id}`}
        onClick={(e) => follow(e, ".folder", ".module-papers[data-loaded]")}
      >
        <span className="flap">
          <span>{folder.title}</span>
          <small>
            {!total && "No papers"}
            <ArrowUpRight />
          </small>
        </span>
      </Link>
      {total > 0 && (
        <div className="folder-count">
          <button
            ref={toggle}
            className="fan-toggle"
            aria-label={`Browse ${total} papers in ${folder.code}`}
            aria-expanded={active}
            onClick={() => setOpen(open === "pinned" ? false : "pinned")}
          >
            <Files size={14} />
            {total} {total === 1 ? "paper" : "papers"}
            <ChevronUp size={14} />
          </button>
          {active && browsable && (
            <span className="thumb-controls">
              <button aria-label="Previous paper" onClick={() => thumb(-1)}>
                <ChevronLeft size={16} />
              </button>
              <button aria-label="Next paper" onClick={() => thumb(1)}>
                <ChevronRight size={16} />
              </button>
            </span>
          )}
        </div>
      )}
      <div
        className="fan"
        inert={!active}
        data-browsable={browsable || undefined}
        onPointerDown={(e) => {
          moved.current = false;
          if (!browsable || !e.isPrimary || e.button !== 0) return;
          drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
        }}
        onPointerMove={(e) => {
          const start = drag.current;
          if (!start || start.id !== e.pointerId) return;
          if (!e.buttons) {
            release();
            return;
          }
          const dx = e.clientX - start.x;
          if (!moved.current) {
            if (
              Math.abs(dx) < 6 ||
              Math.abs(dx) < Math.abs(e.clientY - start.y)
            )
              return;
            moved.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            offset.stop();
          }
          offset.set(Math.max(-46, Math.min(46, dx * 0.55)));
        }}
        onPointerUp={(e) => {
          const start = drag.current;
          if (!start || start.id !== e.pointerId) return;
          const dx = e.clientX - start.x;
          if (moved.current && Math.abs(dx) > 32) thumb(dx < 0 ? 1 : -1);
          release();
        }}
        onPointerCancel={release}
        onLostPointerCapture={(e) => {
          if (e.target === e.currentTarget && drag.current) release();
        }}
        onClickCapture={(e) => {
          if (moved.current && e.detail) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
        onWheel={(e) => {
          if (
            !browsable ||
            Math.abs(e.deltaX) < 10 ||
            Math.abs(e.deltaX) < Math.abs(e.deltaY)
          )
            return;
          const now = performance.now();
          if (now - wheelTime.current > settle.duration * 1000)
            thumb(Math.sign(e.deltaX));
          wheelTime.current = now;
        }}
      >
        <motion.div className="fan-bundle" style={{ x: offset }}>
          {stack.map((p, i) => {
            const ready = p.state === "ready";
            const to = ready
              ? `/papers/${p.id}/practice`
              : `/modules/${folder.id}`;
            // Each edge leaves the next title exposed, even while lifting a sheet.
            const depth = stack.length - 1 - i;
            const lift = [47, 97, 155][depth];
            const angle = stack.length === 1 ? -1.8 : [-1.1, 2.2, -3.3][depth];
            const spread = stack.length === 1 ? 0 : [-0.5, 2.3, -1.4][depth];
            const rest = `translateX(0%) translateY(-${6 + grain(p.id) * 5}px) rotate(${(grain(p.id) - 0.5) * 3}deg)`;
            const label = p.complete
              ? "Completed"
              : p.id === current
                ? "Current paper"
                : ready
                  ? ""
                  : "Setup";
            return (
              <motion.div
                className="leaf"
                data-slot={i}
                key={p.id}
                initial={{ transform: rest }}
                animate={{
                  transform: active
                    ? `translateX(${spread}%) translateY(-${lift}px) rotate(${angle}deg)`
                    : rest,
                }}
                transition={
                  reduced
                    ? { duration: 0 }
                    : {
                        ...settle,
                        delay: (active ? i : depth) * 0.035,
                      }
                }
              >
                <Link
                  className="leaf-link"
                  data-leaf={p.id}
                  draggable={false}
                  aria-label={[p.title, label].filter(Boolean).join(" · ")}
                  title={p.title}
                  href={to}
                  onClick={(e) =>
                    follow(
                      e,
                      ".leaf-link",
                      ready ? ".exam" : ".module-papers[data-loaded]",
                    )
                  }
                >
                  <span className="leaf-print">
                    <span className="exam-name">{p.title}</span>
                    {p.complete ? (
                      <PenMark correct seed={p.id} />
                    ) : p.id === current ? (
                      <span className="exam-clip" aria-hidden="true" />
                    ) : !ready ? (
                      <small>Setup</small>
                    ) : null}
                  </span>
                </Link>
              </motion.div>
            );
          })}
        </motion.div>
        {browsable && active && (
          <span className="fan-announcement" aria-live="polite">
            {ordered[first].title}, {first + 1} of {total}. Swipe or use the
            left and right arrow keys.
          </span>
        )}
      </div>
      <Colours folder={folder} />
    </div>
  );
}

"use client";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
} from "motion/react";
import { useEffect, useId, useRef, useState } from "react";
import { settle } from "@/components/folio/motion";

export function Fold({
  folded,
  onToggle,
  disabled,
}: {
  folded: boolean;
  onToggle: () => void;
  disabled: boolean;
}) {
  const id = useId(),
    reduced = useReducedMotion();
  const size = useMotionValue(folded ? 1 : 0.24);
  const drag = useRef<{ x: number; y: number; start: number } | null>(null),
    moved = useRef(false);
  const [hover, setHover] = useState(false);
  const resting = folded ? 1 : hover ? 0.58 : 0.24;
  useEffect(() => {
    if (drag.current) return;
    const playback = animate(size, resting, reduced ? { duration: 0 } : settle);
    return () => playback.stop();
  }, [resting, reduced, size]);
  function restore() {
    drag.current = null;
    animate(size, resting, reduced ? { duration: 0 } : settle);
  }
  const label = folded ? "Unfold corner" : "Fold corner for review";
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={folded}
      disabled={disabled}
      className="dog-ear"
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") setHover(true);
      }}
      onPointerLeave={() => setHover(false)}
      onPointerDown={(e) => {
        if (e.button !== 0 || !e.isPrimary || disabled) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        size.stop();
        moved.current = false;
        drag.current = { x: e.clientX, y: e.clientY, start: size.get() };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const travel = (d.x - e.clientX + e.clientY - d.y) / 2;
        if (Math.abs(travel) > 3) moved.current = true;
        if (moved.current)
          size.set(Math.max(0.1, Math.min(1.15, d.start + travel / 54)));
      }}
      onPointerCancel={restore}
      onPointerUp={() => {
        if (!drag.current) return;
        drag.current = null;
        if (moved.current && size.get() > 0.67 !== folded) onToggle();
        else restore();
      }}
      onClick={(e) => {
        if (!moved.current || e.detail === 0) onToggle();
      }}
    >
      <motion.svg
        viewBox="0 0 56 56"
        aria-hidden="true"
        style={{ scale: size, transformOrigin: "100% 0%" }}
      >
        <defs>
          <linearGradient id={id} x1="0" y1="1" x2=".52" y2=".48">
            <stop stopColor={folded ? "#efbd58" : "#e8e2cf"} />
            <stop offset=".32" stopColor={folded ? "#ffdf8d" : "#fffdf5"} />
            <stop offset=".83" stopColor={folded ? "#edbe65" : "#e4decd"} />
            <stop offset="1" stopColor={folded ? "#ba8837" : "#bab4a5"} />
          </linearGradient>
        </defs>
        <path d="M0 0H56V56Z" fill="var(--bg)" />
        <path
          d="M0 0 Q7 35 0 56 Q29 50 56 56Z"
          fill={`url(#${id})`}
          style={{ filter: "drop-shadow(-2px 3px 2px #50351345)" }}
        />
        <path d="M0 0L56 56" stroke="#ae966a" strokeWidth=".65" />
      </motion.svg>
      <span>{label}</span>
    </button>
  );
}

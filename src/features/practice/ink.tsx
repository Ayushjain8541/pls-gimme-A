"use client";
import { useId } from "react";
import { grain } from "@/components/folio/motion";

// The nib leaves a wider downstroke. Reveal the filled silhouettes through
// a moving stroke mask so the ink tapers instead of ending in round caps.
export function PenMark({
  correct,
  seed,
  draw = false,
}: {
  correct: boolean;
  seed: string;
  draw?: boolean;
}) {
  const mask = useId();
  const n = grain(seed),
    x = grain(seed + "x") * 4 - 2,
    y = grain(seed + "y") * 4 - 2;
  const elbow = 13 + 4 * n;
  const shape = correct
    ? `M3 21 Q7 20 ${elbow} 30 Q26 12 42 3 Q29 16 ${elbow + 2} 34 Q${elbow} 37 ${elbow - 2} 34 Q8 26 3 23Z`
    : `M6 5 Q8 4 11 7 L${35 + n * 3} 35 Q23 26 7 9Z M38 3 Q29 14 9 35 Q6 38 4 34 Q16 19 38 3Z`;
  return (
    <svg
      aria-hidden="true"
      className={"pen " + (correct ? "correct" : "incorrect")}
      viewBox="-3 -3 51 46"
      style={{ transform: `translate(${x}px,${y}px) rotate(${n * 8 - 4}deg)` }}
    >
      {draw && (
        <defs>
          <mask id={mask}>
            <path
              className="ink-reveal"
              d={
                correct
                  ? `M2 22 L${elbow} 33 Q26 14 43 2`
                  : "M5 4 L39 36 M39 2 L3 37"
              }
              stroke="white"
              strokeWidth="10"
              strokeLinecap="round"
              fill="none"
              pathLength="1"
            />
          </mask>
        </defs>
      )}
      <path
        d={shape}
        fill="currentColor"
        mask={draw ? `url(#${mask})` : undefined}
      />
    </svg>
  );
}

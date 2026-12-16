"use client";
import { Dialog } from "@base-ui/react/dialog";
import { Slider } from "@base-ui/react/slider";
import { Columns2, GripHorizontal, Layers2, X } from "lucide-react";
import { useState } from "react";
import { RichContent } from "@/components/RichContent";
import type { AttemptView } from "./service";

// Aceternity Compare's layered reveal, turned vertically and made scrollable
// for real text, maths and PDF figures instead of two fixed-size images.
export function TracingPaper({ attempt }: { attempt: AttemptView }) {
  const [split, setSplit] = useState(false),
    [position, setPosition] = useState(50);
  const f = attempt.feedback;
  if (!f || attempt.response.kind !== "written") return null;
  return (
    <Dialog.Root>
      <Dialog.Trigger className="button trace-trigger">
        <Layers2 size={16} />
        Compare on tracing paper
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="shade" />
        <Dialog.Popup className="tracing-dialog">
          <header>
            <Dialog.Title>Compare answers</Dialog.Title>
            <Dialog.Close className="icon-button" aria-label="Close comparison">
              <X size={20} />
            </Dialog.Close>
          </header>
          <Dialog.Description>
            {split
              ? "Read both answers at your own pace."
              : "Drag the crease to reveal more of either sheet."}{" "}
            {f.reference.origin === "official"
              ? "Official reference."
              : "AI-generated reference, unverified."}
          </Dialog.Description>
          <div className="trace-tools">
            {!split && (
              <>
                <button onClick={() => setPosition(0)}>Reference</button>
                <button onClick={() => setPosition(100)}>My answer</button>
              </>
            )}
            <button onClick={() => setSplit(!split)}>
              {split ? <Layers2 size={15} /> : <Columns2 size={15} />}
              {split ? "Tracing paper" : "Side by side"}
            </button>
          </div>
          <div className={"trace-layers" + (split ? " split" : "")}>
            <section
              className="trace-reference"
              aria-label="Reference sheet"
              tabIndex={0}
              style={
                split ? undefined : { clipPath: `inset(0 0 ${position}% 0)` }
              }
            >
              <strong>Reference answer</strong>
              <RichContent
                blocks={f.reference.content}
                attemptId={attempt.id}
              />
            </section>
            <section
              className="trace-work"
              aria-label="Submitted answer"
              tabIndex={0}
              style={
                split
                  ? undefined
                  : { clipPath: `inset(${100 - position}% 0 0 0)` }
              }
            >
              <strong>Your working</strong>
              <div className="written-copy">{attempt.response.text}</div>
            </section>
            {!split && (
              <Slider.Root
                className="trace-slider"
                orientation="vertical"
                value={position}
                onValueChange={setPosition}
              >
                <Slider.Control className="trace-control">
                  <Slider.Track className="trace-track">
                    <Slider.Thumb
                      className="crease"
                      aria-label="Reveal your answer"
                      getAriaValueText={(_, value) =>
                        `${value}% your answer, ${100 - value}% reference`
                      }
                    >
                      <GripHorizontal size={20} />
                    </Slider.Thumb>
                  </Slider.Track>
                </Slider.Control>
              </Slider.Root>
            )}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

"use client";
import { animate } from "motion";
import { useRouter } from "next/navigation";
import type { MouseEvent } from "react";

import { settle } from "./timing";
export { settle };

// Stable variations so that a marked paper looks identical when reopened.
export function grain(seed: string) {
  let hash = 2166136261;
  for (const c of seed) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
  return (hash >>> 0) / 4294967296;
}

let coverId: string | undefined;
export function originCover() {
  return coverId;
}

function waitForSheet(selector: string) {
  return new Promise<HTMLElement | null>((resolve) => {
    function check() {
      const target = document.querySelector<HTMLElement>(selector);
      if (target) finish(target);
    }
    function finish(target: HTMLElement | null) {
      observer.disconnect();
      clearTimeout(timer);
      resolve(target);
    }
    const observer = new MutationObserver(check);
    const timer = setTimeout(() => finish(null), 700);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["data-paper", "data-folder", "data-loaded"],
    });
    check();
  });
}

// Capture the outgoing node before routing. The destination may arrive one or
// two requests after the Next layout, so wait for the actual sheet, not a timer.
export function usePaperTurn() {
  const router = useRouter();
  function turn(href: string, source: HTMLElement | null, target: string) {
    if (!source || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      router.push(href);
      return;
    }
    const from = source.getBoundingClientRect();
    if (!document.startViewTransition) {
      router.push(href);
      void waitForSheet(target).then((el) => {
        if (!el) return;
        const to = el.getBoundingClientRect();
        animate(
          el,
          {
            transform: [
              `translate(${from.left - to.left}px,${from.top - to.top}px) scale(${from.width / to.width},${from.height / to.height})`,
              "translate(0px,0px) scale(1,1)",
            ],
            transformOrigin: "top left",
          },
          settle,
        ).then(() => {
          el.style.removeProperty("transform");
          el.style.removeProperty("transform-origin");
        });
      });
      return;
    }
    source.style.viewTransitionName = "folio-sheet";
    let destination: HTMLElement | null = null;
    const transition = document.startViewTransition(async () => {
      source.style.removeProperty("view-transition-name");
      router.push(href);
      destination = await waitForSheet(target);
      if (destination) destination.style.viewTransitionName = "folio-sheet";
    });
    void transition.ready.catch(() => {});
    void transition.finished.finally(() => {
      source.style.removeProperty("view-transition-name");
      destination?.style.removeProperty("view-transition-name");
    });
  }
  function follow(
    e: MouseEvent<HTMLAnchorElement>,
    source: string,
    target: string,
  ) {
    if (
      e.defaultPrevented ||
      e.button !== 0 ||
      e.altKey ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.detail === 0
    )
      return;
    const el =
      e.currentTarget.closest<HTMLElement>(source) ??
      document.querySelector<HTMLElement>(source);
    if (!el) return;
    e.preventDefault();
    if (target === ".exam" || target === ".result-stack") {
      if (!el.matches(".exam,.result-stack")) coverId = el.dataset.cover;
    }
    turn(e.currentTarget.pathname + e.currentTarget.search, el, target);
  }
  return { follow, turn };
}

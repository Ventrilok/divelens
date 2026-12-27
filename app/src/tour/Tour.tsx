// A guided tour on the screen: a veil, one zone lit, and a bubble next to it.
// The browser's modal dialog holds the focus, gives Escape and blocks the
// page behind. The lit zone is measured on every frame, so that the light
// follows it when the window or the screen changes.

import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { t } from "../i18n";
import { placeBubble, visiblePart, type Bubble, type Rect } from "./tours";

/** Whether the system's web view has the modal dialog a tour needs (macOS 11 may not). */
export const toursWork = typeof HTMLDialogElement === "function";

/** Around the lit zone, up to its outline. */
const PADDING = 6;

/** The element lit for `zone`; none when it is not on the screen. */
function zoneElement(zone: string): Element | undefined {
  return [...document.querySelectorAll(`[data-tour="${zone}"]`)].find((el) => el.getClientRects().length > 0);
}

/** The bubbles whose zone is on the screen now. */
export const onScreen = (bubbles: Bubble[]) => bubbles.filter((b) => zoneElement(b.zone));

function rectOf(el: Element): Rect {
  const r = el.getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height };
}

/** The part of `el` in view. */
function partInView(el: Element): Rect {
  const clips: Rect[] = [];
  for (let p = el.parentElement; p; p = p.parentElement) {
    if (getComputedStyle(p).overflow !== "visible") clips.push(rectOf(p));
  }
  return visiblePart(rectOf(el), clips);
}

export function BubbleCard({
  bubble,
  rank,
  total,
  mainRef,
  onSkip,
  onBack,
  onNext,
  onDone,
  onGuide,
}: {
  bubble: Bubble;
  rank: number;
  total: number;
  /** The button on the right, Next or Done. */
  mainRef?: RefObject<HTMLButtonElement | null>;
  onSkip: () => void;
  onBack: () => void;
  onNext: () => void;
  onDone: () => void;
  onGuide: () => void;
}) {
  const last = rank === total;
  return (
    <>
      <div aria-live="polite" aria-atomic="true">
        <h3 id="tour-title">{t(bubble.title)}</h3>
        <p id="tour-text">{t(bubble.text)}</p>
      </div>
      {last && (
        <button type="button" className="link tour-guide" onClick={onGuide}>
          {t("tour.guide")}
        </button>
      )}
      <div className="tour-foot">
        <span id="tour-rank" className="cnt" aria-live="polite">{t("tour.rank", { n: rank, total })}</span>
        {!last && (
          <button type="button" className="btn btn-g btn-small" onClick={onSkip}>
            {t("tour.skip")}
          </button>
        )}
        {rank > 1 && (
          <button type="button" className="btn btn-s btn-small" onClick={onBack}>
            {t("coll.back")}
          </button>
        )}
        <button ref={mainRef} type="button" className="btn btn-p btn-small" onClick={last ? onDone : onNext}>
          {t(last ? "tour.done" : "sel.next")}
        </button>
      </div>
    </>
  );
}

export function Tour({
  bubbles,
  returnFocus,
  onSkip,
  onDone,
  onGuide,
  onClosed,
}: {
  /** Those on the screen when the tour starts, at least one. */
  bubbles: Bubble[];
  /** Takes the focus once the tour is closed. */
  returnFocus: RefObject<HTMLButtonElement | null>;
  onSkip: () => void;
  onDone: () => void;
  /** Opens the user guide; the tour stays open. */
  onGuide: () => void;
  /** The lit zone is gone: closed, not seen. */
  onClosed: () => void;
}) {
  const [i, setI] = useState(0);
  const [at, setAt] = useState<{ zone: Rect; bubble: { x: number; y: number } } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => {
      el.close();
      returnFocus.current?.focus();
    };
  }, []);

  useLayoutEffect(() => {
    main.current?.focus();
    let frame = 0;
    let last = "";
    const follow = () => {
      const el = zoneElement(bubbles[i].zone);
      if (!el) return onClosed();
      const look = () => {
        const zone = partInView(el);
        const { offsetWidth: w, offsetHeight: h } = card.current!;
        return { zone, bubble: placeBubble(zone, { w, h }, { w: window.innerWidth, h: window.innerHeight }) };
      };
      if (JSON.stringify(look()) !== last) {
        // To the top of the view: the most room is left under it, for the bubble.
        el.scrollIntoView({ block: "start" });
        const now = look();
        last = JSON.stringify(now);
        setAt(now);
      }
      frame = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, [i]);

  return (
    <dialog
      ref={dialog}
      className="tour"
      aria-labelledby="tour-title tour-text tour-rank"
      // Escape, or the web view, closed it: as "Skip". Still open: the answer to an earlier close.
      onClose={() => dialog.current && !dialog.current.open && onSkip()}
    >
      {at && (
        <div
          className="tour-hole"
          style={{
            left: at.zone.x - PADDING,
            top: at.zone.y - PADDING,
            width: at.zone.w + 2 * PADDING,
            height: at.zone.h + 2 * PADDING,
          }}
        />
      )}
      <div ref={card} className="tour-bubble" style={{ left: at?.bubble.x, top: at?.bubble.y }}>
        <BubbleCard
          bubble={bubbles[i]}
          rank={i + 1}
          total={bubbles.length}
          mainRef={main}
          onSkip={onSkip}
          onBack={() => setI(i - 1)}
          onNext={() => setI(i + 1)}
          onDone={onDone}
          onGuide={onGuide}
        />
      </div>
    </dialog>
  );
}

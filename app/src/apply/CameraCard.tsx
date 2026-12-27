// One camera and its clock offset (spec F5), as step 3 of the journey
// shows it on either path: photo count, offset slider and field,
// "Suggest", and a gauge of its photos in the dives. Ignoring the camera is
// offered only where the path allows it.

import { useLayoutEffect, useRef, useState } from "react";
import {
  clampOffset,
  entryOffset,
  entryText,
  eraseOffset,
  offsetField,
  SLIDER_RANGE_MIN,
  SLIDER_STEP_MIN,
  startEntry,
  typeOffset,
  type OffsetEntry,
} from "./cameras";
import { t, tn } from "../i18n";
import type { Camera } from "../types";
import { Icon } from "../ui/Icon";

/** Offset typed to the minute, always as ±HH:MM; arrows add or remove a minute. */
function OffsetField({
  offset,
  label,
  onOffset,
  disabled,
}: {
  offset: number;
  label: string;
  onOffset: (min: number) => void;
  disabled: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  // Set while Escape leaves the field: blur then drops what was typed.
  const dropped = useRef(false);
  // null: not editing.
  const [entry, setEntry] = useState<OffsetEntry | null>(null);
  const shown = entry ?? startEntry(offset);
  // The caret stands where the next digit goes: before the ":" until the hours are done.
  useLayoutEffect(() => {
    if (!entry || entry.fresh) return;
    const at = entry.onMinutes ? entryText(entry).length : 1 + entry.hours.length;
    input.current?.setSelectionRange(at, at);
  }, [entry]);
  // Everything selected: the next digit replaces it all.
  const current = () => {
    const el = input.current;
    const all = el !== null && el.selectionStart === 0 && el.selectionEnd === el.value.length;
    return all ? { ...shown, fresh: true } : shown;
  };
  const type = (text: string) => setEntry([...text].reduce(typeOffset, current()));
  return (
    <span className="off">
      <input
        ref={input}
        className="inp off-field"
        aria-label={label}
        disabled={disabled}
        value={entryText(shown)}
        onFocus={() => setEntry(startEntry(offset))}
        // Characters go through onBeforeInput; anything else (cut, drop) is undone.
        onChange={() => {}}
        onBeforeInput={(e) => {
          e.preventDefault();
          type(e.data);
        }}
        onPaste={(e) => {
          e.preventDefault();
          type(e.clipboardData.getData("text"));
        }}
        onBlur={() => {
          if (!dropped.current) onOffset(entryOffset(shown));
          dropped.current = false;
          setEntry(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          else if (e.key === "Escape") {
            dropped.current = true;
            e.currentTarget.blur();
          } else if (e.key === "Backspace" || e.key === "Delete") {
            e.preventDefault();
            setEntry(eraseOffset(current()));
          } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            const next = clampOffset(entryOffset(shown) + (e.key === "ArrowUp" ? 1 : -1));
            onOffset(next);
            setEntry(startEntry(next));
          }
        }}
      />
      {/* For the mouse only: with the keyboard, + and - are typed in the field. */}
      <button
        type="button"
        className="off-sign"
        tabIndex={-1}
        aria-hidden="true"
        disabled={disabled}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          if (entry) setEntry({ ...entry, negative: !entry.negative });
          else onOffset(0 - offset);
        }}
      />
    </span>
  );
}

export function CameraCard({
  camera,
  offset,
  remembered,
  inDives,
  outside,
  gauge,
  note,
  onOffset,
  onSuggest,
  ignored = false,
  onIgnore,
  disabled = false,
}: {
  camera: Camera;
  offset: number;
  /** The offset shown is the one last applied to this camera. */
  remembered: boolean;
  /** Photos in the dives, and the other photos of the camera. */
  inDives: number;
  outside: number;
  /** Text next to the gauge. */
  gauge: string;
  /** Said under the card (no offset to suggest), or null. */
  note: string | null;
  onOffset: (min: number) => void;
  onSuggest: () => void;
  ignored?: boolean;
  /** Without it, the camera cannot be ignored. */
  onIgnore?: (ignored: boolean) => void;
  /** Frozen while the screen writes: nothing on the card can be changed. */
  disabled?: boolean;
}) {
  const warn = !ignored && inDives === 0;
  const name = camera.model ?? t("coll.unknownCamera");
  const total = inDives + outside;
  return (
    <div className={`cam ${warn ? "cam-warn" : ""} ${ignored ? "cam-off" : ""}`} data-tour="camera">
      <div className="cam-h">
        {warn ? (
          <Icon name="warn" className="warn" />
        ) : ignored ? (
          <Icon name="close" className="muted" />
        ) : (
          <Icon name="check" className="accent" />
        )}
        <div className="cam-n">
          <b>{name}</b>
          <span>
            {camera.serial && `${t("coll.serial", { n: camera.serial })} · `}
            {tn("coll.photos", camera.photos)}
          </span>
        </div>
        {onIgnore && (
          <label className="ign">
            <input type="checkbox" checked={ignored} disabled={disabled} onChange={(e) => onIgnore(e.target.checked)} />
            {t("coll.ignore")}
          </label>
        )}
      </div>
      {ignored ? (
        <p className="muted small">{t("coll.ignored")}</p>
      ) : (
        <>
          <div className="cam-c">
            <div className="slider">
              <input
                type="range"
                min={-SLIDER_RANGE_MIN}
                max={SLIDER_RANGE_MIN}
                step={SLIDER_STEP_MIN}
                value={Math.max(-SLIDER_RANGE_MIN, Math.min(SLIDER_RANGE_MIN, offset))}
                aria-label={t("coll.offset", { camera: name })}
                aria-valuetext={offsetField(offset)}
                disabled={disabled}
                onChange={(e) => onOffset(Number(e.target.value))}
              />
              <div className="slider-scale" aria-hidden="true">
                <span>−14 h</span>
                <span>0</span>
                <span>+14 h</span>
              </div>
            </div>
            <OffsetField offset={offset} label={t("coll.offsetField", { camera: name })} onOffset={onOffset} disabled={disabled} />
            <button type="button" className="mini" onClick={onSuggest} disabled={disabled}>
              <Icon name="spark" size={15} />
              {t("coll.suggest")}
            </button>
          </div>
          {remembered && <span className="cam-tag">{t("coll.remembered")}</span>}
          <div className={`cam-f ${warn ? "warn" : ""}`}>
            <span className="bar">
              <span className="bar-fill" style={{ width: `${total > 0 ? (100 * inDives) / total : 0}%` }} />
            </span>
            <span>{gauge}</span>
          </div>
          {note && <p className="muted small">{note}</p>}
        </>
      )}
    </div>
  );
}

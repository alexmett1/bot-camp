"use client";
import { useRef } from "react";
import type { Fragment } from "@/content/types";

/**
 * One query string, two ways to change it: typing, or tapping a fragment,
 * which inserts at the last cursor position. Both call the same onChange.
 */
export function QueryEditor({
  value,
  onChange,
  fragments,
  label,
  onFocusChange,
  onSubmitShortcut,
}: {
  value: string;
  onChange: (v: string) => void;
  fragments: Fragment[];
  label: string;
  onFocusChange?: (focused: boolean) => void;
  onSubmitShortcut?: () => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  /** Cursor position, valid only for the exact text it was recorded on (Reset invalidates it). */
  const sel = useRef<{ start: number; end: number; forValue: string } | null>(null);

  const remember = () => {
    const el = ref.current;
    if (el) sel.current = { start: el.selectionStart, end: el.selectionEnd, forValue: el.value };
  };

  const insert = (text: string) => {
    const saved = sel.current && sel.current.forValue === value ? sel.current : null;
    let { start, end } = saved ?? defaultCursor(value);
    // A cursor parked after the final semicolon would create a second statement.
    if (start === end && value.slice(start).trim() === "" && value.slice(0, start).trimEnd().endsWith(";")) {
      ({ start, end } = defaultCursor(value));
    }
    const before = value.slice(0, start);
    const after = value.slice(end);
    const lead = before.length && !/[\s(]$/.test(before) ? " " : "";
    const trail = after.length && !/^[\s);,]/.test(after) ? " " : "";
    const next = before + lead + text + trail + after;
    const caret = (before + lead + text).length;
    sel.current = { start: caret, end: caret, forValue: next };
    onChange(next);
  };

  return (
    <div className="editor">
      <label htmlFor="sql-editor" className="editor-label">{label}</label>
      <textarea
        id="sql-editor"
        ref={ref}
        className="code-input"
        value={value}
        rows={5}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        inputMode="text"
        enterKeyHint="enter"
        onChange={(e) => { onChange(e.target.value); sel.current = { start: e.target.selectionStart, end: e.target.selectionEnd, forValue: e.target.value }; }}
        onSelect={remember}
        onKeyUp={remember}
        onClick={remember}
        onFocus={() => onFocusChange?.(true)}
        onBlur={() => { remember(); onFocusChange?.(false); }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            onSubmitShortcut?.();
          }
        }}
      />
      {fragments.length > 0 && (
        <div className="chips" role="group" aria-label="Code fragments: tap to insert at the cursor">
          {fragments.map((f) => (
            <button
              key={f.label}
              type="button"
              className="chip"
              onPointerDown={(e) => e.preventDefault() /* keep the cursor where it was */}
              onClick={() => insert(f.text)}
            >
              <code>{f.label}</code>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** With no cursor yet, insert before a trailing semicolon. */
function defaultCursor(v: string) {
  const trimmed = v.replace(/\s+$/, "");
  const pos = trimmed.endsWith(";") ? trimmed.length - 1 : trimmed.length;
  return { start: pos, end: pos };
}

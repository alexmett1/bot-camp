"use client";
import type { SourceDoc } from "@/content/types";
import { pick } from "@/engine/grading/rows";
import type { Row } from "@/engine/sql/types";

export function ChatView({ lines }: { lines: { who: string; text: string }[] }) {
  return (
    <ol className="chat" aria-label="Conversation">
      {lines.map((l, i) => {
        const bot = /\(simulated\)|bot/i.test(l.who) || i % 2 === 1;
        return (
          <li key={i} className={`chat-line ${bot ? "from-bot" : "from-person"}`}>
            <span className="chat-who">{l.who}</span>
            <span className="chat-text">{l.text}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function CodeBlock({ code, caption }: { code: string; caption?: string }) {
  return (
    <figure className="code-figure">
      {caption && <figcaption>{caption}</figcaption>}
      <pre className="code-block" tabIndex={0}><code>{code}</code></pre>
    </figure>
  );
}

const isSimulated = (d: SourceDoc) => /simulated/i.test(d.kind);

/**
 * Dated source documents. With `onToggle`, each passage becomes a button
 * the player taps to cite it.
 */
export function DocsView({
  docs, cited, onToggle, disabled,
}: { docs: SourceDoc[]; cited?: Set<string>; onToggle?: (passageId: string) => void; disabled?: boolean }) {
  return (
    <div className="docs">
      <p className="fiction-note">All sources are fictional camp documents.</p>
      {docs.map((d) => (
        <article key={d.id} className={`doc ${isSimulated(d) ? "doc-sim" : ""}`} aria-labelledby={`doc-${d.id}`}>
          <header>
            <h4 id={`doc-${d.id}`}>{d.title}</h4>
            <p className="doc-meta">
              <span className="doc-kind">{d.kind}</span> · <time>{d.date}</time> · {d.author}
            </p>
          </header>
          <ul className="passages">
            {d.passages.map((p) =>
              onToggle ? (
                <li key={p.id}>
                  <button
                    type="button"
                    className={`passage ${cited?.has(p.id) ? "cited" : ""}`}
                    aria-pressed={cited?.has(p.id)}
                    onClick={() => onToggle(p.id)}
                    disabled={disabled}
                  >
                    <span className="cite-mark" aria-hidden>{cited?.has(p.id) ? "✓ cited" : "cite"}</span>
                    {p.text}
                  </button>
                </li>
              ) : (
                <li key={p.id} className="passage static">{p.text}</li>
              ),
            )}
          </ul>
        </article>
      ))}
    </div>
  );
}

/** One bar per label, from the rows a query returned. */
export function CountsView({
  rows, label, value, unit, title, compare,
}: { rows: Row[]; label: string; value: string; unit: string; title: string; compare?: Row[] }) {
  const bars = rows.map((r) => ({ label: String(pick(r, label) ?? "?"), n: Number(pick(r, value) ?? 0) }));
  const truth = new Map((compare ?? []).map((r) => [String(pick(r, label)), Number(pick(r, value))]));
  const max = Math.max(1, ...bars.map((b) => b.n), ...truth.values());
  return (
    <figure className="counts">
      <figcaption>{title}</figcaption>
      {bars.length === 0 && <p className="muted">No rows returned.</p>}
      <ul>
        {bars.map((b, i) => {
          const t = truth.get(b.label);
          const status = compare ? (t === b.n ? "ok" : "bad") : "";
          return (
            <li key={i} className={`bar-row ${status}`}>
              <span className="bar-label">{b.label}</span>
              <span className="bar-track" aria-hidden>
                <span className="bar" style={{ width: `${(Math.max(0, b.n) / max) * 100}%` }} />
              </span>
              <span className="bar-n">
                {b.n} {unit}
                {compare && t !== undefined && t !== b.n && <span className="bar-truth"> (should be {t})</span>}
                {compare && t === undefined && <span className="bar-truth"> (shouldn&apos;t be listed)</span>}
              </span>
            </li>
          );
        })}
      </ul>
    </figure>
  );
}

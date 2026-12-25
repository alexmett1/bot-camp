import type { Cell, Row } from "@/engine/sql/types";

export type RowMark = "correct" | "wrong" | "duplicate" | "missed" | "focus" | "predicted-hit" | "predicted-miss" | "predicted-extra";

const MARK_LABEL: Record<RowMark, string> = {
  correct: "delivered correctly",
  wrong: "wrong delivery",
  duplicate: "duplicate tray",
  missed: "still waiting",
  focus: "this row",
  "predicted-hit": "predicted ✓",
  "predicted-miss": "returned, not predicted",
  "predicted-extra": "predicted, not returned",
};

export function RowsTable({
  caption,
  columns,
  rows,
  marks,
  activeIndex,
  selectable,
  selected,
  onToggle,
  empty = "No rows.",
}: {
  caption: string;
  columns: string[];
  rows: Row[];
  marks?: (RowMark | undefined)[];
  activeIndex?: number;
  selectable?: boolean;
  selected?: Set<number>;
  onToggle?: (index: number) => void;
  empty?: string;
}) {
  const cols = [...new Set(columns)];
  return (
    <div className="table-wrap" role="region" aria-label={caption} tabIndex={0}>
      <table className="rows">
        <caption>{caption}</caption>
        <thead>
          <tr>
            {selectable && <th scope="col"><span className="sr-only">Predict</span></th>}
            {cols.map((c) => <th key={c} scope="col">{c}</th>)}
            {marks && <th scope="col"><span className="sr-only">Result</span></th>}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr><td colSpan={cols.length + 2} className="empty">{empty}</td></tr>
          )}
          {rows.map((r, i) => {
            const mark = marks?.[i];
            const isSel = selected?.has(i);
            return (
              <tr
                key={i}
                className={[mark ? `mark-${mark}` : "", i === activeIndex ? "active" : "", isSel ? "selected" : ""].join(" ")}
                onClick={selectable ? () => onToggle?.(i) : undefined}
              >
                {selectable && (
                  <td className="pick">
                    <input
                      type="checkbox"
                      checked={!!isSel}
                      onChange={() => onToggle?.(i)}
                      onClick={(e) => e.stopPropagation()}
                      aria-label={`Predict row with ${cols.map((c) => `${c} ${fmt(r[c])}`).join(", ")}`}
                    />
                  </td>
                )}
                {cols.map((c) => <td key={c}>{fmt(r[c])}</td>)}
                {marks && (
                  <td className="mark">{mark && <span className={`pill pill-${mark}`}>{MARK_LABEL[mark]}</span>}</td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function fmt(v: Cell | undefined) {
  if (v === null || v === undefined) return <span className="null">NULL</span>;
  return String(v);
}

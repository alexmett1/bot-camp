import type { Cell, Dataset, TableFixture } from "./types";

function literal(value: Cell): string {
  if (value === null) return "NULL";
  if (typeof value === "number") return String(value);
  return `'${value.replace(/'/g, "''")}'`;
}

function tableSql(t: TableFixture): string {
  const cols = t.columns.map((c) => `"${c.name}" ${c.type}`).join(", ");
  const create = `CREATE TABLE "${t.name}" (${cols});`;
  const inserts = t.rows.map(
    (r) =>
      `INSERT INTO "${t.name}" VALUES (${t.columns.map((c) => literal(r[c.name] ?? null)).join(", ")});`,
  );
  return [create, ...inserts].join("\n");
}

export function datasetToSql(d: Dataset): string {
  return d.tables.map(tableSql).join("\n");
}

/** iOS "smart punctuation" turns ' into ’ — SQL needs the plain characters. */
export function normalizeQuery(q: string): string {
  return q.replace(/[\u2018\u2019\u201B\u2032]/g, "'").replace(/[\u201C\u201D\u2033]/g, '"');
}

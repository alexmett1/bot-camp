import { copyFileSync, mkdirSync } from "node:fs";
mkdirSync("public/sql", { recursive: true });
for (const f of ["sql-wasm.js", "sql-wasm.wasm"]) {
  copyFileSync(`node_modules/sql.js/dist/${f}`, `public/sql/${f}`);
}
console.log("copied sql.js runtime to public/sql");

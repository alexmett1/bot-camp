import { copyFileSync, mkdirSync } from "node:fs";

// Runtime files served locally so the game works offline, with no CDN.
mkdirSync("public/sql", { recursive: true });
for (const f of ["sql-wasm.js", "sql-wasm.wasm"]) {
  copyFileSync(`node_modules/sql.js/dist/${f}`, `public/sql/${f}`);
}
mkdirSync("public/pyodide", { recursive: true });
for (const f of ["pyodide.mjs", "pyodide.asm.mjs", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"]) {
  copyFileSync(`node_modules/pyodide/${f}`, `public/pyodide/${f}`);
}
console.log("copied sql.js and pyodide runtimes to public/");

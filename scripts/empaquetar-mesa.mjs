// Nitro agrupa el módulo de PGLite. Sus recursos se cargan desde la misma carpeta.
import { access, copyFile } from "node:fs/promises";
import { join } from "node:path";

const libs = ".vercel/output/functions/__server.func/_libs";
await access(join(libs, "electric-sql__pglite.mjs"));
for (const recurso of ["pglite.data", "pglite.wasm", "initdb.wasm"]) {
  await copyFile(join("node_modules/@electric-sql/pglite/dist", recurso), join(libs, recurso));
}

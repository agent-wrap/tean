/**
 * Writes book/sandbox/ts-libs.json: the lib.*.d.ts files the sandbox's
 * type checker needs, taken from the installed TypeScript. Part of
 * `bun run book:sandbox`.
 */
import { readFileSync } from "node:fs";
import { collectLibs } from "./typecheck.ts";

export const readLib = (name: string): string => readFileSync(new URL(`../../node_modules/typescript/lib/${name}`, import.meta.url), "utf8");

if (import.meta.main) {
  const libs = collectLibs(readLib);
  const out = new URL("../../book/sandbox/ts-libs.json", import.meta.url);
  await Bun.write(out, JSON.stringify(libs));
  console.log(`ts-libs.json: ${Object.keys(libs).length} files`);
}

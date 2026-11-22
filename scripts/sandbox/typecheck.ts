/**
 * The sandbox's type checker: the TypeScript compiler over an in-memory
 * set of files. The browser runs it in a worker (typecheck-worker.ts);
 * book-gates.ts runs the same function over every file in book/tryit/,
 * so a snippet that is clean here is clean in the reader's browser.
 *
 * Files are keyed as the sandbox keys them: "tryit/ch04-1.ts".
 */
import type * as TS from "typescript";

export interface TypeProblem {
  path: string;
  from: number;
  to: number;
  line: number;
  col: number;
  message: string;
}

/** The lib.*.d.ts files the checker needs, by file name. */
export type Libs = Record<string, string>;

export const ROOT_LIB = "lib.es2023.d.ts";

// The snippets run in a Web Worker with console.log forwarded to the
// page. That is the only global they have beyond the language's own.
const GLOBALS = "declare const console: { log(...args: unknown[]): void; error(...args: unknown[]): void; warn(...args: unknown[]): void };\n";
const GLOBALS_PATH = "/lib/sandbox-globals.d.ts";

// An import that reaches into src/ gets the bundled checker at run time.
// Its sources are not on the site, so each imported name is typed `any`.
const KERNEL_IMPORT = /import\s+\{([^}]*)\}\s+from\s+"([^"]*\/src\/[^"]*)"/g;

function resolve(from: string, spec: string): string {
  const parts = from.split("/").slice(0, -1);
  for (const p of spec.split("/")) {
    if (p === "..") parts.pop();
    else if (p !== ".") parts.push(p);
  }
  return parts.join("/");
}

function kernelShims(files: Record<string, string>): Map<string, string> {
  const names = new Map<string, Set<string>>();
  for (const [path, text] of Object.entries(files)) {
    for (const m of text.matchAll(KERNEL_IMPORT)) {
      const target = `/${resolve(path, m[2] ?? "")}`;
      const set = names.get(target) ?? new Set<string>();
      for (const n of (m[1] ?? "").split(",")) if (n.trim() !== "") set.add(n.trim());
      names.set(target, set);
    }
  }
  const shims = new Map<string, string>();
  for (const [target, set] of names) shims.set(target, [...set].map((n) => `export declare const ${n}: any;\n`).join(""));
  return shims;
}

/**
 * The repository's tsconfig, minus the unused-binding checks: a reader
 * halfway through an edit should not be told about an unused import.
 */
function options(ts: typeof TS): TS.CompilerOptions {
  return {
    target: ts.ScriptTarget.ES2023,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    strict: true,
    noUncheckedIndexedAccess: true,
    exactOptionalPropertyTypes: true,
    noFallthroughCasesInSwitch: true,
    noImplicitReturns: true,
    noPropertyAccessFromIndexSignature: true,
    verbatimModuleSyntax: true,
    allowImportingTsExtensions: true,
    noEmit: true,
    skipLibCheck: true,
    types: [],
  };
}

export function makeChecker(ts: typeof TS, libs: Libs): (files: Record<string, string>) => TypeProblem[] {
  const opts = options(ts);
  const parsed = new Map<string, { text: string; file: TS.SourceFile }>();
  let previous: TS.Program | undefined;

  return (files) => {
    const virtual = new Map<string, string>([[GLOBALS_PATH, GLOBALS], ...kernelShims(files)]);
    for (const [name, text] of Object.entries(libs)) virtual.set(`/lib/${name}`, text);
    for (const [path, text] of Object.entries(files)) virtual.set(`/${path}`, text);

    const host: TS.CompilerHost = {
      fileExists: (f) => virtual.has(f),
      readFile: (f) => virtual.get(f),
      getSourceFile: (f, languageVersion) => {
        const text = virtual.get(f);
        if (text === undefined) return undefined;
        const hit = parsed.get(f);
        if (hit?.text === text) return hit.file;
        const file = ts.createSourceFile(f, text, languageVersion, true);
        parsed.set(f, { text, file });
        return file;
      },
      getDefaultLibFileName: () => `/lib/${ROOT_LIB}`,
      getDefaultLibLocation: () => "/lib",
      writeFile: () => undefined,
      getCurrentDirectory: () => "/",
      getCanonicalFileName: (f) => f,
      useCaseSensitiveFileNames: () => true,
      getNewLine: () => "\n",
    };

    const roots = [GLOBALS_PATH, ...Object.keys(files).map((p) => `/${p}`)];
    const program = ts.createProgram(roots, opts, host, previous);
    previous = program;

    const problems: TypeProblem[] = [];
    for (const d of ts.getPreEmitDiagnostics(program)) {
      if (d.file === undefined || d.start === undefined) continue;
      const path = d.file.fileName.slice(1);
      if (!(path in files)) continue;
      const { line, character } = d.file.getLineAndCharacterOfPosition(d.start);
      problems.push({
        path,
        from: d.start,
        to: d.start + (d.length ?? 0),
        line: line + 1,
        col: character + 1,
        message: ts.flattenDiagnosticMessageText(d.messageText, "\n"),
      });
    }
    return problems;
  };
}

/** ROOT_LIB and every lib it references, read with `read`. */
export function collectLibs(read: (name: string) => string): Libs {
  const libs: Libs = {};
  const visit = (name: string): void => {
    if (name in libs) return;
    const text = read(name);
    libs[name] = text;
    for (const m of text.matchAll(/\/\/\/ <reference lib="([^"]+)" \/>/g)) visit(`lib.${m[1] ?? ""}.d.ts`);
  };
  visit(ROOT_LIB);
  return libs;
}

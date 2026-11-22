/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
/**
 * The book's live sandbox. Runs in the reader's browser; nothing is sent
 * anywhere.
 *
 * scripts/mdbook-sandbox.ts turns each `<!-- live: ... -->` block of a
 * chapter into a <div class="sandbox">. This script replaces that div
 * with an editor, the files the snippet imports as further tabs, a Run
 * button, and the output. Code runs in a Web Worker, so an endless loop
 * can be stopped: TypeScript types are stripped with sucrase, imports
 * between the book's files are resolved from the tabs, and an import
 * that reaches into src/ gets the real checker, bundled.
 *
 * The TypeScript compiler runs in a second worker (typecheck-worker.ts),
 * loaded on the first edit or run. Its errors are underlined in the
 * editor and listed above the output. They never stop a run: breaking
 * the kernel and running it anyway is part of the book.
 *
 * Built by `bun run book:sandbox` into book/sandbox/sandbox.js.
 */
import { EditorView, basicSetup } from "codemirror";
import { EditorState, RangeSetBuilder } from "@codemirror/state";
import { keymap, Decoration, ViewPlugin, type DecorationSet, type ViewUpdate } from "@codemirror/view";
import { setDiagnostics, lintGutter } from "@codemirror/lint";
import { javascript } from "@codemirror/lang-javascript";
import { syntaxHighlighting } from "@codemirror/language";
import { classHighlighter } from "@lezer/highlight";
import { transform } from "sucrase";
import type { TypeProblem } from "./typecheck.ts";

const TIMEOUT_MS = 5000;
const IMPORT = /(?:from|import)\s+"(\.[^"]+)"/g;

/** "tryit/ch04-1.ts" + "./terms.ts" -> "tryit/terms.ts" */
function resolve(from: string, spec: string): string {
  const parts = from.split("/").slice(0, -1);
  for (const p of spec.split("/")) {
    if (p === "..") parts.pop();
    else if (p !== ".") parts.push(p);
  }
  return parts.join("/");
}

const isKernel = (spec: string): boolean => spec.includes("/src/");

const sources = new Map<string, Promise<string>>();
function fetchSource(path: string): Promise<string> {
  let p = sources.get(path);
  if (p === undefined) {
    p = fetch(path).then((r) => (r.ok ? r.text().then((t) => t.replace(/\n$/, "")) : Promise.reject(new Error(`${path}: ${r.status}`))));
    sources.set(path, p);
  }
  return p;
}

/** The entry file and everything it imports, in first-seen order. */
async function loadFiles(entry: string): Promise<Map<string, string>> {
  const files = new Map<string, string>();
  const visit = async (path: string): Promise<void> => {
    if (files.has(path)) return;
    const text = await fetchSource(path);
    files.set(path, text);
    for (const m of text.matchAll(IMPORT)) {
      const spec = m[1] ?? "";
      if (!isKernel(spec)) await visit(resolve(path, spec));
    }
  };
  await visit(entry);
  return files;
}

// The worker: a tiny CommonJS loader over the tabs, with console.log
// forwarded to the page.
const WORKER = `
self.onmessage = (ev) => {
  const { modules, entry, kernelUrl } = ev.data;
  const cache = {};
  const fmt = (x) => typeof x === "string" ? x : typeof x === "bigint" ? x + "n" : (() => { try { return JSON.stringify(x) ?? String(x); } catch { return String(x); } })();
  console.log = console.error = console.warn = (...a) => postMessage({ type: "log", text: a.map(fmt).join(" ") });
  const resolve = (from, spec) => {
    const parts = from.split("/").slice(0, -1);
    for (const p of spec.split("/")) { if (p === "..") parts.pop(); else if (p !== ".") parts.push(p); }
    return parts.join("/");
  };
  const load = (path) => {
    if (cache[path]) return cache[path].exports;
    const code = modules[path];
    if (code === undefined) throw new Error("cannot find " + path);
    const module = (cache[path] = { exports: {} });
    const require = (spec) => {
      if (spec.includes("/src/")) { if (!self.TEAN) importScripts(kernelUrl); return self.TEAN; }
      return load(resolve(path, spec));
    };
    new Function("require", "module", "exports", code)(require, module, module.exports);
    return module.exports;
  };
  try { load(entry); postMessage({ type: "done" }); }
  catch (e) { postMessage({ type: "error", text: e && e.message ? e.name + ": " + e.message : String(e) }); }
};`;
const workerUrl = URL.createObjectURL(new Blob([WORKER], { type: "text/javascript" }));

interface RunResult {
  output: string;
  error: string | null;
}

function run(files: Map<string, string>, entry: string, onLine: (line: string) => void): { result: Promise<RunResult>; stop: () => void } {
  const modules: Record<string, string> = {};
  try {
    for (const [path, text] of files) {
      modules[path] = transform(text, { transforms: ["typescript", "imports"], filePath: path }).code;
    }
  } catch (e) {
    return { result: Promise.resolve({ output: "", error: (e as Error).message }), stop: () => undefined };
  }
  const worker = new Worker(workerUrl);
  const lines: string[] = [];
  let finish: (r: RunResult) => void = () => undefined;
  const result = new Promise<RunResult>((res) => (finish = res));
  const timer = setTimeout(() => {
    worker.terminate();
    finish({ output: lines.join("\n"), error: `stopped after ${TIMEOUT_MS / 1000} seconds: an endless loop?` });
  }, TIMEOUT_MS);
  const end = (error: string | null): void => {
    clearTimeout(timer);
    worker.terminate();
    finish({ output: lines.join("\n"), error });
  };
  worker.onmessage = (ev: MessageEvent<{ type: string; text?: string }>): void => {
    if (ev.data.type === "log") {
      lines.push(ev.data.text ?? "");
      onLine(ev.data.text ?? "");
    } else end(ev.data.type === "error" ? (ev.data.text ?? "error") : null);
  };
  worker.onerror = (ev): void => { end(ev.message); };
  worker.postMessage({ modules, entry, kernelUrl: new URL("sandbox/tean-kernel.js", document.baseURI).href });
  return { result, stop: () => { end("stopped"); } };
}

// ---------------------------------------------------------------------
// Type checking, in a worker shared by every block on the page.
// ---------------------------------------------------------------------

let typeWorker: Worker | null = null;
let typeWorkerDead = false;
let nextRequest = 0;
const waiting = new Map<number, (problems: TypeProblem[] | null) => void>();

/** The type errors in these files, or null if the checker is unavailable. */
function typecheck(files: Map<string, string>): Promise<TypeProblem[] | null> {
  if (typeWorkerDead) return Promise.resolve(null);
  if (typeWorker === null) {
    typeWorker = new Worker(new URL("sandbox/typecheck.js", document.baseURI));
    typeWorker.onmessage = (ev: MessageEvent<{ id: number; problems: TypeProblem[] | null }>): void => {
      waiting.get(ev.data.id)?.(ev.data.problems);
      waiting.delete(ev.data.id);
    };
    typeWorker.onerror = (): void => {
      typeWorkerDead = true;
      for (const done of waiting.values()) done(null);
      waiting.clear();
    };
  }
  const id = nextRequest++;
  const libsUrl = new URL("sandbox/ts-libs.json", document.baseURI).href;
  return new Promise((done) => {
    waiting.set(id, done);
    typeWorker?.postMessage({ id, files: Object.fromEntries(files), libsUrl });
  });
}

// ---------------------------------------------------------------------
// Exercises: every line with a TODO on it is tinted, so the reader sees
// where to type before reading a word.
// ---------------------------------------------------------------------

const todoLine = Decoration.line({ class: "cm-todo" });
function findTodos(view: EditorView): DecorationSet {
  const marks = new RangeSetBuilder<Decoration>();
  for (const { from, to } of view.visibleRanges) {
    for (let pos = from; pos <= to; ) {
      const line = view.state.doc.lineAt(pos);
      if (line.text.includes("TODO")) marks.add(line.from, line.from, todoLine);
      pos = line.to + 1;
    }
  }
  return marks.finish();
}
const todoLines = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = findTodos(view);
    }
    update(u: ViewUpdate): void {
      if (u.docChanged || u.viewportChanged) this.decorations = findTodos(u.view);
    }
  },
  { decorations: (plugin) => plugin.decorations },
);

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text = ""): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = cls;
  e.textContent = text;
  return e;
}

async function mount(host: HTMLElement): Promise<void> {
  const entry = host.dataset["file"] ?? "";
  const expected = host.dataset["expected"];
  const solution = host.dataset["solution"];
  const isExercise = host.classList.contains("exercise");
  const original = await loadFiles(entry);
  const files = new Map(original);
  let current = entry;

  const tabs = el("div", "sandbox-tabs");
  const editorHost = el("div", "sandbox-editor");
  // mdBook binds keys on the document: s and / open search, the arrows
  // turn the page. A key typed in the editor must not reach them.
  for (const type of ["keydown", "keypress", "keyup"]) editorHost.addEventListener(type, (ev) => { ev.stopPropagation(); });
  const bar = el("div", "sandbox-bar");
  const runBtn = el("button", "sandbox-run", "Run");
  const resetBtn = el("button", "sandbox-reset", "Reset");
  const status = el("span", "sandbox-status");
  const types = el("div", "sandbox-types");
  const out = el("pre", "sandbox-output");
  out.hidden = true;
  types.hidden = true;
  runBtn.title = "Run (Ctrl/Cmd + Enter)";

  const states = new Map<string, EditorState>();
  const makeState = (text: string): EditorState =>
    EditorState.create({
      doc: text,
      extensions: [
        basicSetup,
        EditorView.lineWrapping,
        lintGutter(),
        ...(isExercise ? [todoLines] : []),
        javascript({ typescript: true }),
        syntaxHighlighting(classHighlighter),
        keymap.of([{ key: "Mod-Enter", run: () => (void go(), true) }]),
        EditorView.updateListener.of((u) => {
          if (!u.docChanged) return;
          files.set(current, u.state.doc.toString());
          clearTimeout(recheckTimer);
          recheckTimer = setTimeout(() => void recheck(), 500);
        }),
      ],
    });
  for (const [path, text] of files) states.set(path, makeState(text));
  const view = new EditorView({ state: states.get(entry) ?? makeState(""), parent: editorHost });

  // Type errors: underlined in the open tab, listed under the buttons.
  let problems: TypeProblem[] = [];
  let recheckTimer: ReturnType<typeof setTimeout> | undefined;
  let checks = 0;
  const showProblems = (): void => {
    const size = view.state.doc.length;
    const here = problems.filter((p) => p.path === current && p.from <= size);
    view.dispatch(setDiagnostics(view.state, here.map((p) => ({ from: p.from, to: Math.min(Math.max(p.to, p.from), size), severity: "error", message: p.message }))));
    for (const t of tabs.children) t.classList.toggle("has-errors", problems.some((p) => p.path === (t as HTMLElement).dataset["path"]));
    types.hidden = problems.length === 0;
    types.replaceChildren(el("div", "sandbox-types-title", `TypeScript: ${problems.length} type error${problems.length === 1 ? "" : "s"}. The code still runs.`));
    for (const p of problems) {
      const row = el("button", "sandbox-type-error", `${p.path.split("/").pop() ?? p.path}:${p.line}:${p.col}  ${p.message}`);
      row.onclick = (): void => {
        select(p.path);
        view.dispatch({ selection: { anchor: Math.min(p.from, view.state.doc.length) }, scrollIntoView: true });
        view.focus();
      };
      types.append(row);
    }
  };
  async function recheck(): Promise<void> {
    clearTimeout(recheckTimer);
    const mine = ++checks;
    const found = await typecheck(files);
    if (mine !== checks || found === null) return;
    problems = found;
    showProblems();
  }

  const select = (path: string): void => {
    if (path === current) return;
    states.set(current, view.state);
    current = path;
    view.setState(states.get(path) ?? makeState(""));
    showProblems();
    for (const t of tabs.children) t.classList.toggle("active", (t as HTMLElement).dataset["path"] === path);
  };
  for (const path of files.keys()) {
    const tab = el("button", "sandbox-tab", path.split("/").pop() ?? path);
    tab.dataset["path"] = path;
    tab.classList.toggle("active", path === entry);
    tab.onclick = (): void => { select(path); };
    tabs.append(tab);
  }
  if (files.size === 1) tabs.hidden = true;

  const setAll = (next: Map<string, string>): void => {
    for (const [path, text] of next) {
      files.set(path, text);
      states.set(path, makeState(text));
    }
    view.setState(states.get(current) ?? makeState(""));
    void recheck();
  };

  let stop: (() => void) | null = null;
  async function go(): Promise<void> {
    stop?.();
    files.set(current, view.state.doc.toString());
    void recheck();
    out.hidden = false;
    out.textContent = "";
    out.classList.remove("failed");
    status.textContent = "running…";
    status.className = "sandbox-status";
    const r = run(files, entry, (line) => { out.append(`${line}\n`); });
    stop = r.stop;
    const { output, error } = await r.result;
    stop = null;
    out.textContent = output + (error === null ? "" : `${output === "" ? "" : "\n"}${error}`);
    out.classList.toggle("failed", error !== null);
    if (error !== null) {
      status.textContent = "";
    } else if (isExercise) {
      const solved = output.includes("✓") && !output.includes("✗");
      status.textContent = solved ? "✓ solved" : "not yet";
      status.classList.add(solved ? "ok" : "differs");
    } else if (expected !== undefined) {
      const same = output.trimEnd() === expected.trimEnd();
      status.textContent = same ? "✓ the output the chapter expects" : "differs from the chapter's output";
      status.classList.add(same ? "ok" : "differs");
    } else status.textContent = "";
  }

  runBtn.onclick = (): void => void go();
  resetBtn.onclick = (): void => {
    setAll(original);
    problems = [];
    showProblems();
    out.hidden = true;
    status.textContent = "";
  };
  bar.append(runBtn, resetBtn);
  if (solution !== undefined) {
    const solBtn = el("button", "sandbox-solution", "Show a solution");
    solBtn.onclick = async (): Promise<void> => {
      const text = await fetchSource(solution);
      select(entry);
      setAll(new Map([[entry, text]]));
    };
    bar.append(solBtn);
  }
  bar.append(status);

  const parts: HTMLElement[] = [tabs, editorHost, bar, types, out];
  if (isExercise) parts.unshift(el("div", "sandbox-label", "Exercise · change the highlighted lines, then Run"));
  host.replaceChildren(...parts);
  host.classList.add("ready");
}

function start(): void {
  for (const host of document.querySelectorAll<HTMLElement>("div.sandbox[data-file]")) {
    mount(host).catch((e: unknown) => {
      // Leave the static block in place; say why the live one is missing.
      host.append(el("p", "sandbox-error", `Live sandbox unavailable: ${String(e)}`));
    });
  }
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
else start();

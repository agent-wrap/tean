/**
 * The sandbox's type checker as a Web Worker: the TypeScript compiler,
 * bundled, plus typecheck.ts. Built by `bun run book:sandbox` into
 * book/sandbox/typecheck.js and loaded the first time a reader edits or
 * runs a block.
 *
 * Request:  { id, files, libsUrl }      Reply:  { id, problems }
 */
import ts from "typescript";
import { makeChecker, type Libs, type TypeProblem } from "./typecheck.ts";

interface Request {
  id: number;
  files: Record<string, string>;
  libsUrl: string;
}

const scope = globalThis as unknown as {
  onmessage: (ev: { data: Request }) => void;
  postMessage: (reply: { id: number; problems: TypeProblem[] | null }) => void;
};

let checker: Promise<(files: Record<string, string>) => TypeProblem[]> | null = null;

scope.onmessage = (ev): void => {
  const { id, files, libsUrl } = ev.data;
  checker ??= fetch(libsUrl)
    .then((r) => r.json() as Promise<Libs>)
    .then((libs) => makeChecker(ts, libs));
  checker.then(
    (check) => { scope.postMessage({ id, problems: check(files) }); },
    () => { scope.postMessage({ id, problems: null }); },
  );
};

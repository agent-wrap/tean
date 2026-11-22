/**
 * What the sandbox gives a snippet that imports from src/: the real
 * checker, as one browser bundle (book/sandbox/tean-kernel.js). The
 * loader ignores which src/ file was named and hands over this whole
 * namespace, so every name a chapter imports must be exported here.
 */
import * as checker from "../../src/checker.ts";
import * as parser from "../../src/export/parser.ts";

(globalThis as { TEAN?: unknown }).TEAN = { ...checker, ...parser };

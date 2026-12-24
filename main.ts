// JSONL object filter: keep exactly the lines that are one JSON object.
//
// The grader runs this with no argument: the single file in /input is
// <id>.in and the answer goes to /output/<id>.out. A line ends at LF
// and nowhere else, so the file is split on the LF byte; a trailing LF
// does not create a further line, and a last line without LF still
// counts. Every kept line is written byte for byte as read (leading
// spaces, tabs and a trailing CR included) followed by one LF.
//
// A line passes when the whole line is one JSON value and that value
// is an object (RFC 8259): arrays, strings, numbers, true/false/null,
// malformed JSON and blank lines are dropped. JSON.parse decides the
// grammar exactly; a cheap byte pre-check first (first non-whitespace
// byte must be "{" and last must be "}") so non-object lines never
// reach the parser. JSON whitespace is space, tab and CR here (LF is
// the line delimiter), so any other character beside the braces makes
// the pre-check or the parse fail, as it should. Duplicate keys, an
// empty key, "__proto__", huge numbers (1e400) and lone surrogate
// escapes all parse as objects and pass. An empty input file has no
// lines and yields an empty output file, which is still written.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const LF = 0x0a;
const SPACE = 0x20;
const TAB = 0x09;
const CR = 0x0d;
const OPEN_BRACE = 0x7b;
const CLOSE_BRACE = 0x7d;

function isJsonWhitespace(byte: number): boolean {
  return byte === SPACE || byte === TAB || byte === CR;
}

// True when the line's bytes form exactly one JSON object.
function isObjectLine(line: Buffer): boolean {
  let start = 0;
  let end = line.length;
  while (start < end && isJsonWhitespace(line[start])) start++;
  while (end > start && isJsonWhitespace(line[end - 1])) end--;
  if (start >= end) return false;
  if (line[start] !== OPEN_BRACE || line[end - 1] !== CLOSE_BRACE) {
    return false;
  }
  let value: unknown;
  try {
    value = JSON.parse(line.toString("utf8", start, end));
  } catch {
    return false;
  }
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// One pass over the bytes; kept lines are views into the input buffer,
// so a 20 MB file costs one read, one parse per candidate line and one
// concat for the answer, well inside the per-test time caps.
function filterBytes(data: Buffer): Buffer {
  const kept: Buffer[] = [];
  const newline = Buffer.from([LF]);
  let lineStart = 0;
  for (let i = 0; i < data.length; i++) {
    if (data[i] !== LF) continue;
    const line = data.subarray(lineStart, i);
    if (isObjectLine(line)) kept.push(line, newline);
    lineStart = i + 1;
  }
  // A final line with no LF after it is a line like any other; when
  // the file ends with LF (or is empty) there is no further line.
  if (lineStart < data.length) {
    const line = data.subarray(lineStart);
    if (isObjectLine(line)) kept.push(line, newline);
  }
  return Buffer.concat(kept);
}

function main(): void {
  const inputDir = "/input";
  const names = readdirSync(inputDir).filter((name) => name.endsWith(".in"));
  if (names.length !== 1) {
    throw new Error(`expected exactly one .in file in /input, got ${names.length}`);
  }
  const id = names[0].slice(0, -".in".length);
  const data = readFileSync(join(inputDir, names[0]));
  const answer = filterBytes(data);
  mkdirSync("/output", { recursive: true });
  writeFileSync(join("/output", `${id}.out`), answer);
}

main();

import test from "node:test";
import assert from "node:assert/strict";

import {
  defaultOptions,
  isSecretKey,
  looksLikeSecretValue,
  parseKeyList,
} from "../src/patterns.ts";
import {
  countRedactions,
  detectFormat,
  redactEnv,
  redactEnvLine,
  redactJson,
  redactJsonText,
} from "../src/redact.ts";
import { parseArgs, redactText } from "../src/cli.ts";

test("parseKeyList trims and drops empty entries", () => {
  assert.deepEqual(parseKeyList(" TOKEN, ,secret ,"), ["TOKEN", "secret"]);
});

test("isSecretKey matches hinted names", () => {
  assert.equal(isSecretKey("API_KEY", defaultOptions()), true);
  assert.equal(isSecretKey("HOME", defaultOptions()), false);
});

test("explicit keys are added to the hint list", () => {
  const options = { ...defaultOptions(), keys: ["SESSION"] };
  assert.equal(isSecretKey("SESSION", options), true);
  assert.equal(isSecretKey("MY_TOKEN", options), true);
});

test("looksLikeSecretValue ignores short and numeric values", () => {
  const options = defaultOptions();
  assert.equal(looksLikeSecretValue("1234567890", options), false);
  assert.equal(looksLikeSecretValue("abc", options), false);
  assert.equal(looksLikeSecretValue("Abc12345xyz", options), true);
});

test("redactEnv keeps comments and blank lines", () => {
  const text = "# note\n\nTOKEN=supersecretvalue1\n";
  const out = redactEnv(text, defaultOptions());
  assert.match(out, /^# note/);
  assert.match(out, /TOKEN=\[REDACTED\]/);
});

test("redactEnvLine keeps quoted values quoted", () => {
  const line = 'SECRET="my long secret"';
  assert.equal(redactEnvLine(line, defaultOptions()), 'SECRET="[REDACTED]"');
});

test("redactEnv leaves plain values alone", () => {
  const out = redactEnv("HOME=/home/user\nPORT=8080\n", defaultOptions());
  assert.equal(out, "HOME=/home/user\nPORT=8080\n");
});

test("redactJson walks nested objects", () => {
  const input = {
    user: "ana",
    nested: { apiKey: "abcd1234efgh" },
    list: ["plain", { token: "tok_9f8e7d6c" }],
  };
  const out = redactJson(input, defaultOptions()) as Record<string, unknown>;
  const nested = out.nested as Record<string, unknown>;
  const list = out.list as unknown[];
  const inner = list[1] as Record<string, unknown>;
  assert.equal(nested.apiKey, "[REDACTED]");
  assert.equal(inner.token, "[REDACTED]");
});

test("redactJson keeps array order and plain entries", () => {
  const out = redactJson({ list: ["first", "second", "third"] }, defaultOptions()) as Record<string, unknown>;
  assert.deepEqual(out.list, ["first", "second", "third"]);
});

test("redactJsonText returns pretty printed json", () => {
  const out = redactJsonText('{"secret":"abcdef12345"}', defaultOptions());
  assert.match(out, /\n  "secret": "\[REDACTED\]"/);
});

test("detectFormat spots json documents", () => {
  assert.equal(detectFormat('{"a":1}'), "json");
  assert.equal(detectFormat("A=1\n"), "env");
});

test("countRedactions counts new masks only", () => {
  assert.equal(countRedactions("A=1\n", "A=[REDACTED]\n", "[REDACTED]"), 1);
  assert.equal(countRedactions("A=[REDACTED]\n", "A=[REDACTED]\n", "[REDACTED]"), 0);
});

test("parseArgs reads flags and file", () => {
  const options = parseArgs([".env", "--keys", "TOKEN,SECRET", "--min-length", "12", "--report"]);
  assert.equal(options.file, ".env");
  assert.deepEqual(options.keys, ["TOKEN", "SECRET"]);
  assert.equal(options.minLength, 12);
  assert.equal(options.report, true);
});

test("parseArgs rejects unknown flags", () => {
  assert.throws(() => parseArgs(["--nope"]), /unknown option/);
});

test("redactText honours an explicit json format", () => {
  const options = { ...defaultOptions(), file: "", format: "json" as const, report: false };
  const out = redactText('{"token":"abcdef12345"}', options);
  assert.match(out, /\[REDACTED\]/);
});

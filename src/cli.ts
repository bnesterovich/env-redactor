import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

import { defaultOptions, parseKeyList, type RedactOptions } from "./patterns.ts";
import { countRedactions, detectFormat, redactEnv, redactJsonText } from "./redact.ts";

export type Format = "auto" | "env" | "json";

export type CliOptions = RedactOptions & {
  file: string;
  format: Format;
  report: boolean;
};

class HelpRequested extends Error {
  constructor() {
    super("help");
    this.name = "HelpRequested";
  }
}

const USAGE = [
  "Usage: redact [file] [options]",
  "",
  "Options:",
  "  --keys a,b,c           extra key names treated as secret",
  "  --mask text            replacement text (default: [REDACTED])",
  "  --min-length n         minimum value length for the heuristic (default: 8)",
  "  --format env|json|auto input format (default: auto)",
  "  --report               print a redaction count to stderr",
  "  -h, --help             show this message",
  "",
  "Reads stdin when no file is given.",
].join("\n");

export function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = {
    ...defaultOptions(),
    file: "",
    format: "auto",
    report: false,
  };
  const rest: string[] = [];
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--keys") {
      options.keys = parseKeyList(argv[index + 1] ?? "");
      index += 1;
    } else if (arg === "--mask") {
      options.mask = argv[index + 1] ?? options.mask;
      index += 1;
    } else if (arg === "--min-length") {
      options.minLength = parseMinLength(argv[index + 1]);
      index += 1;
    } else if (arg === "--format") {
      options.format = parseFormat(argv[index + 1]);
      index += 1;
    } else if (arg === "--report") {
      options.report = true;
    } else if (arg === "-h" || arg === "--help") {
      throw new HelpRequested();
    } else if (arg.startsWith("-")) {
      throw new Error(`unknown option ${arg}`);
    } else {
      rest.push(arg);
    }
  }
  if (rest.length > 1) {
    throw new Error("expected at most one file argument");
  }
  options.file = rest[0] ?? "";
  return options;
}

function parseMinLength(raw: string | undefined): number {
  const parsed = Number.parseInt(raw ?? "", 10);
  if (Number.isNaN(parsed) || parsed < 1) {
    throw new Error("--min-length expects a positive integer");
  }
  return parsed;
}

function parseFormat(raw: string | undefined): Format {
  if (raw === "env" || raw === "json" || raw === "auto") {
    return raw;
  }
  throw new Error("--format expects env, json, or auto");
}

export function redactText(text: string, options: CliOptions): string {
  const format = options.format === "auto" ? detectFormat(text) : options.format;
  return format === "json" ? redactJsonText(text, options) : redactEnv(text, options);
}

function main(): number {
  try {
    const options = parseArgs(process.argv.slice(2));
    const text = options.file === "" ? readFileSync(0, "utf8") : readFileSync(options.file, "utf8");
    const output = redactText(text, options);
    process.stdout.write(output.endsWith("\n") ? output : `${output}\n`);
    if (options.report) {
      const total = countRedactions(text, output, options.mask);
      process.stderr.write(`redacted ${total} value${total === 1 ? "" : "s"}\n`);
    }
    return 0;
  } catch (error) {
    if (error instanceof HelpRequested) {
      process.stdout.write(`${USAGE}\n`);
      return 0;
    }
    process.stderr.write(`${(error as Error).message}\n`);
    return 1;
  }
}

const entry = process.argv[1];
if (entry !== undefined && import.meta.url === pathToFileURL(entry).href) {
  process.exitCode = main();
}

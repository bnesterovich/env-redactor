import { defaultOptions, shouldRedact, type RedactOptions } from "./patterns.ts";

const QUOTE_CHARS = "\"'";

export type EnvLine = {
  key: string;
  prefix: string;
  quote: string;
  value: string;
};

export function splitEnvLine(line: string): EnvLine | null {
  const trimmed = line.trim();
  if (trimmed === "" || trimmed.startsWith("#")) {
    return null;
  }
  const eq = line.indexOf("=");
  if (eq <= 0) {
    return null;
  }
  const key = line.slice(0, eq).trim();
  const prefix = line.slice(0, eq + 1);
  const { quote, value } = unquote(line.slice(eq + 1).trim());
  return { key, prefix, quote, value };
}

function unquote(raw: string): { quote: string; value: string } {
  const first = raw.charAt(0);
  if (raw.length > 1 && QUOTE_CHARS.includes(first) && raw.endsWith(first)) {
    return { quote: first, value: raw.slice(1, -1) };
  }
  return { quote: "", value: raw };
}

export function redactEnvLine(line: string, options: RedactOptions): string {
  const parsed = splitEnvLine(line);
  if (parsed === null) {
    return line;
  }
  if (!shouldRedact(parsed.key, parsed.value, options)) {
    return line;
  }
  return `${parsed.prefix}${parsed.quote}${options.mask}${parsed.quote}`;
}

export function redactEnv(text: string, options: RedactOptions = defaultOptions()): string {
  return text
    .split("\n")
    .map((line) => redactEnvLine(line, options))
    .join("\n");
}

export function redactJson(value: unknown, options: RedactOptions = defaultOptions()): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => redactJson(item, options));
  }
  if (value !== null && typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (typeof entry === "string" && shouldRedact(key, entry, options)) {
        result[key] = options.mask;
      } else {
        result[key] = redactJson(entry, options);
      }
    }
    return result;
  }
  return value;
}

export function redactJsonText(text: string, options: RedactOptions = defaultOptions()): string {
  const parsed: unknown = JSON.parse(text);
  return JSON.stringify(redactJson(parsed, options), null, 2);
}

export function detectFormat(text: string): "env" | "json" {
  const trimmed = text.trim();
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    return "json";
  }
  return "env";
}

export function countRedactions(before: string, after: string, mask: string): number {
  const count = (text: string): number => {
    if (mask === "") {
      return 0;
    }
    let total = 0;
    let index = text.indexOf(mask);
    while (index !== -1) {
      total += 1;
      index = text.indexOf(mask, index + mask.length);
    }
    return total;
  };
  return Math.max(0, count(after) - count(before));
}

export const DEFAULT_MASK = "[REDACTED]";

const SECRET_KEY_HINT =
  /(secret|token|passwd|password|api[_-]?key|private[_-]?key|credential|auth|session|cookie)/i;

export type RedactOptions = {
  keys: string[];
  mask: string;
  minLength: number;
};

export function defaultOptions(): RedactOptions {
  return { keys: [], mask: DEFAULT_MASK, minLength: 8 };
}

export function normalizeKey(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function isSecretKey(name: string, options: RedactOptions): boolean {
  const normalized = normalizeKey(name);
  if (normalized === "") {
    return false;
  }
  const explicit = options.keys.map(normalizeKey);
  if (explicit.includes(normalized)) {
    return true;
  }
  return SECRET_KEY_HINT.test(normalized);
}

export function looksLikeSecretValue(value: string, options: RedactOptions): boolean {
  const trimmed = value.trim();
  if (trimmed.length < options.minLength) {
    return false;
  }
  if (!/[a-z]/i.test(trimmed)) {
    return false;
  }
  const hasDigit = /[0-9]/.test(trimmed);
  const mixedCase = /[a-z]/.test(trimmed) && /[A-Z]/.test(trimmed);
  const hasSymbol = /[^a-z0-9\s]/i.test(trimmed);
  const score = [hasDigit, mixedCase, hasSymbol].filter(Boolean).length;
  return score >= 2;
}

export function shouldRedact(key: string, value: string, options: RedactOptions): boolean {
  if (value === "" || value === options.mask) {
    return false;
  }
  return isSecretKey(key, options) || looksLikeSecretValue(value, options);
}

export function parseKeyList(raw: string): string[] {
  return raw
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

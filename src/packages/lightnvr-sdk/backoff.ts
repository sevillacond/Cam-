export interface BackoffOptions {
  baseDelayMs?: number;
  maxDelayMs?: number;
  maxAttempts?: number;
  jitterRatio?: number;
}

const DEFAULT_BASE = 1000;
const DEFAULT_MAX = 30000;
const DEFAULT_ATTEMPTS = 6;
const DEFAULT_JITTER = 0.25;

/**
 * Calcula atraso exponencial com jitter para evitar reconexões simultâneas
 * em massa quando o servidor LightNVR reinicia ou oscila (PRD §9 e RF-13).
 */
export function computeBackoffDelay(
  attempt: number,
  options: BackoffOptions = {},
  randomFn: () => number = Math.random
): number {
  const base = options.baseDelayMs ?? DEFAULT_BASE;
  const max = options.maxDelayMs ?? DEFAULT_MAX;
  const jitter = options.jitterRatio ?? DEFAULT_JITTER;

  const safeAttempt = Math.max(0, attempt);
  const exponential = Math.min(max, base * Math.pow(2, safeAttempt));
  const spread = exponential * jitter;
  const offset = (randomFn() * 2 - 1) * spread;
  return Math.max(250, Math.round(exponential + offset));
}

export function shouldRetryAttempt(attempt: number, options: BackoffOptions = {}): boolean {
  const maxAttempts = options.maxAttempts ?? DEFAULT_ATTEMPTS;
  return attempt < maxAttempts;
}

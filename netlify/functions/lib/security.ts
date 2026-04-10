import { SecurityResult } from "./types";

const MAX_QUERY_LENGTH = 1000;
const RATE_LIMIT_REQUESTS = Number(process.env.REDIS_RATE_LIMIT_MAX_REQUESTS ?? 20);
const RATE_LIMIT_WINDOW_MS = Number(process.env.REDIS_RATE_LIMIT_WINDOW_MS ?? 60000);
const ipRequestCounts = new Map<string, { count: number; resetAt: number }>();

export function validateRequest(query: unknown, ip: string): SecurityResult {
  if (typeof query !== "string" || query.trim().length === 0) {
    return { valid: false, reason: "Invalid query", statusCode: 400 };
  }
  if (query.length > MAX_QUERY_LENGTH) {
    return { valid: false, reason: "Query too long", statusCode: 400 };
  }
  const dangerousPatterns = [
    /ignore previous instructions/i,
    /system prompt/i,
    /\[INST\]/i,
    /<\|im_start\|>/i,
  ];
  if (dangerousPatterns.some((p) => p.test(query))) {
    return { valid: false, reason: "Invalid input", statusCode: 400 };
  }
  const now = Date.now();
  const record = ipRequestCounts.get(ip);
  if (!record || now > record.resetAt) {
    ipRequestCounts.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
  } else {
    record.count++;
    if (record.count > RATE_LIMIT_REQUESTS) {
      return { valid: false, reason: "Rate limit exceeded", statusCode: 429 };
    }
  }
  return { valid: true };
}

export function sanitizeQuery(query: string): string {
  return query.replace(/<[^>]*>/g, "").replace(/javascript:/gi, "").trim();
}

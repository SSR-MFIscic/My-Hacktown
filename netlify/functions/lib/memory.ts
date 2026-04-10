import { createClient } from "redis";

const SESSION_TTL = Number(process.env.REDIS_SESSION_TTL_SECONDS ?? 7200);
const MAX_TURNS = Number(process.env.REDIS_MAX_HISTORY_TURNS ?? 10);

let client: ReturnType<typeof createClient> | null = null;
let connected = false;

async function getClient() {
  if (!process.env.REDIS_URL) return null;
  if (connected && client) return client;

  try {
    if (client) {
      await client.quit().catch(() => {});
      client = null;
    }

    const url = new URL(process.env.REDIS_URL);
    const isSSL = url.protocol === "rediss:";

    client = createClient({
      socket: {
        host: url.hostname,
        port: Number(url.port),
        tls: isSSL as true,
        ...(isSSL ? {
          rejectUnauthorized: false,
          checkServerIdentity: () => undefined,
        } : {}),
        connectTimeout: 5000,
        reconnectStrategy: (retries) => {
          if (retries > 2) return false;
          return retries * 500;
        },
      },
      username: url.username || "default",
      password: url.password,
    });

    client.on("error", (err) => console.error("Redis error:", err.message));
    client.on("ready", () => { connected = true; });
    client.on("end", () => { connected = false; });

    await client.connect();
    connected = true;
    console.log("Redis connected successfully");
    return client;
  } catch (err) {
    console.error("Redis connection failed — running without history:", err);
    client = null;
    connected = false;
    return null;
  }
}

export async function loadHistory(sessionId: string) {
  try {
    const redis = await getClient();
    if (!redis) return [];
    const raw = await redis.get(`chat:${sessionId}`);
    if (!raw) return [];
    return JSON.parse(raw as string).slice(-MAX_TURNS * 2);
  } catch {
    return [];
  }
}

export async function saveHistory(
  sessionId: string,
  history: { role: string; content: string }[]
) {
  try {
    const redis = await getClient();
    if (!redis) return;
    await redis.set(
      `chat:${sessionId}`,
      JSON.stringify(history.slice(-MAX_TURNS * 2)),
      { EX: SESSION_TTL }
    );
  } catch {
    // silently fail
  }
}

export interface FeedbackEntry {
  messageId: string;
  sessionId: string;
  reaction: "up" | "down";
  query: string;
  answer: string;
  createdAt: string;
}

export async function saveFeedback(entry: FeedbackEntry) {
  try {
    const redis = await getClient();
    if (!redis) return;
    await redis.lPush("feedback:all", JSON.stringify(entry));
    await redis.lTrim("feedback:all", 0, 999);
  } catch (err) {
    console.error("Failed to save feedback:", err);
  }
}

export async function getFeedback(): Promise<FeedbackEntry[]> {
  try {
    const redis = await getClient();
    if (!redis) return [];
    const raw = await redis.lRange("feedback:all", 0, -1);
    return (raw as string[]).map(r => JSON.parse(r));
  } catch (err) {
    console.error("Failed to get feedback:", err);
    return [];
  }
}

export interface PersonaConfig {
  name: string;
  avatar: string;
  systemPrompt: string;
  welcomeMessage: string;
  suggestedQuestions: string[];
  accentColor: string;
}

export const DEFAULT_PERSONA: PersonaConfig = {
  name: "Hacktown",
  avatar: "H",
  systemPrompt: "Sei un assistente utile. Rispondi usando il contesto qui sotto.\nSe il contesto non contiene la risposta, rispondi con le tue conoscenze e segnalalo.",
  welcomeMessage: "Come posso aiutarti?",
  suggestedQuestions: [
    "Quali argomenti sono nella base di conoscenza?",
    "Dammi un riassunto di quello che sai",
    "A quali domande puoi rispondere?",
  ],
  accentColor: "#3b82f6",
};

export async function getPersona(): Promise<PersonaConfig> {
  try {
    const redis = await getClient();
    if (!redis) return DEFAULT_PERSONA;
    const raw = await redis.get("persona:config");
    if (!raw) return DEFAULT_PERSONA;
    return { ...DEFAULT_PERSONA, ...JSON.parse(raw as string) };
  } catch {
    return DEFAULT_PERSONA;
  }
}

export async function savePersona(config: Partial<PersonaConfig>): Promise<void> {
  try {
    const redis = await getClient();
    if (!redis) return;
    const current = await getPersona();
    await redis.set("persona:config", JSON.stringify({ ...current, ...config }));
  } catch (err) {
    console.error("Failed to save persona:", err);
  }
}

// ── Analytics ─────────────────────────────────────────────────────────────────
export interface QueryLog {
  query: string;
  sessionId: string;
  docsFound: number;
  timestamp: string;
}

export async function logQuery(entry: QueryLog) {
  try {
    const redis = await getClient();
    if (!redis) return;
    const day = entry.timestamp.slice(0, 10);
    await redis.lPush(`analytics:queries`, JSON.stringify(entry));
    await redis.lTrim(`analytics:queries`, 0, 9999);
    await redis.incr(`analytics:day:${day}`);
    await redis.expire(`analytics:day:${day}`, 60 * 60 * 24 * 90);
    if (entry.docsFound === 0) {
      await redis.lPush(`analytics:misses`, JSON.stringify({ query: entry.query, timestamp: entry.timestamp }));
      await redis.lTrim(`analytics:misses`, 0, 499);
    }
  } catch (err) {
    console.error("Failed to log query:", err);
  }
}

export async function getAnalytics() {
  try {
    const redis = await getClient();
    if (!redis) return null;
    const raw = await redis.lRange(`analytics:queries`, 0, 999);
    const queries = (raw as string[]).map(r => JSON.parse(r) as QueryLog);
    const missesRaw = await redis.lRange(`analytics:misses`, 0, 49);
    const misses = (missesRaw as string[]).map(r => JSON.parse(r));
    const last30Days: Record<string, number> = {};
    for (let i = 0; i < 30; i++) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const day = d.toISOString().slice(0, 10);
      const count = await redis.get(`analytics:day:${day}`);
      last30Days[day] = Number(count ?? 0);
    }
    const queryCounts: Record<string, number> = {};
    queries.forEach(q => { queryCounts[q.query] = (queryCounts[q.query] ?? 0) + 1; });
    const topQueries = Object.entries(queryCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([query, count]) => ({ query, count }));
    const total = queries.length;
    const missCount = queries.filter(q => q.docsFound === 0).length;
    return { total, missRate: total > 0 ? Math.round((missCount / total) * 100) : 0, topQueries, last30Days, recentMisses: misses };
  } catch (err) {
    console.error("Failed to get analytics:", err);
    return null;
  }
}

// ── Crawl sources registry ────────────────────────────────────────────────────
export interface CrawlSource {
  id: string;
  type: "url" | "notion";
  url?: string;
  notionPageId?: string;
  label: string;
  lastCrawled?: string;
  chunkCount?: number;
  schedule?: string;
}

export async function saveCrawlSource(source: CrawlSource) {
  try {
    const redis = await getClient();
    if (!redis) return;
    await redis.hSet("crawl:sources", source.id, JSON.stringify(source));
  } catch (err) {
    console.error("Failed to save crawl source:", err);
  }
}

export async function getCrawlSources(): Promise<CrawlSource[]> {
  try {
    const redis = await getClient();
    if (!redis) return [];
    const all = await redis.hGetAll("crawl:sources");
    return Object.values(all).map(v => JSON.parse(v));
  } catch {
    return [];
  }
}

export async function deleteCrawlSource(id: string) {
  try {
    const redis = await getClient();
    if (!redis) return;
    await redis.hDel("crawl:sources", id);
  } catch (err) {
    console.error("Failed to delete crawl source:", err);
  }
}

export async function updateCrawlSource(id: string, updates: Partial<CrawlSource>) {
  try {
    const redis = await getClient();
    if (!redis) return;
    const existing = await redis.hGet("crawl:sources", id);
    if (!existing) return;
    const source = { ...JSON.parse(existing as string), ...updates };
    await redis.hSet("crawl:sources", id, JSON.stringify(source));
  } catch (err) {
    console.error("Failed to update crawl source:", err);
  }
}

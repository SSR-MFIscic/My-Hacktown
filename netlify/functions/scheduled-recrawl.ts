import type { Config } from "@netlify/functions";

export default async (request: Request) => {
  console.log("Running scheduled re-crawl...");
  try {
    const { getCrawlSources } = await import("./lib/memory");
    const sources = await getCrawlSources();
    const toRecrawl = sources.filter(s => {
      if (!s.schedule || !s.lastCrawled) return false;
      const last = new Date(s.lastCrawled).getTime();
      const now = Date.now();
      const intervals: Record<string, number> = {
        hourly: 3600000, daily: 86400000, weekly: 604800000,
      };
      return intervals[s.schedule] && now - last > intervals[s.schedule];
    });
    console.log(`Found ${toRecrawl.length} sources to re-crawl`);
    for (const source of toRecrawl) {
      console.log(`Queuing re-crawl for: ${source.label}`);
    }
    return new Response(JSON.stringify({ recrawled: toRecrawl.length }), { status: 200 });
  } catch (err: any) {
    console.error("Scheduled re-crawl error:", err);
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
};

export const config: Config = {
  schedule: "0 2 * * *",
};

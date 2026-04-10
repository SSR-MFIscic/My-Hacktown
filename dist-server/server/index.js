import express from "express";
import path from "path";
import { fileURLToPath } from "url";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
import cors from "cors";
import dotenv from "dotenv";
import { buildRagGraph } from "../netlify/functions/lib/graph";
import { validateRequest, sanitizeQuery } from "../netlify/functions/lib/security";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { MilvusClient } from "@zilliz/milvus2-sdk-node";
dotenv.config();
const app = express();
const PORT = process.env.PORT ?? 3001;
app.use(cors({ origin: process.env.FRONTEND_URL ?? "http://localhost:5173" }));
app.use(express.json({ limit: "10mb" }));
async function embedDocuments(texts) {
    const response = await fetch(`${process.env.EMBEDDER_BASE_URL}/embeddings`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${process.env.EMBEDDER_API_KEY}`,
        },
        body: JSON.stringify({
            model: process.env.EMBEDDER_MODEL ?? "nvidia/nv-embedqa-e5-v5",
            input: texts,
            input_type: "passage",
            encoding_format: "float",
            truncate: "END",
        }),
    });
    if (!response.ok)
        throw new Error(`Embedder error: ${await response.text()}`);
    const data = await response.json();
    return data.data.sort((a, b) => a.index - b.index).map((d) => d.embedding);
}
app.get("/api/agent", (_, res) => res.json({ status: "ok", ts: Date.now() }));
app.get("/api/ingest", (_, res) => res.json({ status: "ok" }));
app.post("/api/agent", async (req, res) => {
    const ip = req.headers["x-forwarded-for"] ?? req.socket.remoteAddress ?? "unknown";
    const security = validateRequest(req.body?.query, ip);
    if (!security.valid) {
        return res.status(security.statusCode).json({ error: security.reason });
    }
    const query = sanitizeQuery(req.body.query);
    const sessionId = typeof req.body.sessionId === "string"
        ? req.body.sessionId
        : crypto.randomUUID();
    try {
        const graph = buildRagGraph();
        const result = await graph.invoke({
            query,
            sessionId,
            chatHistory: [],
            documents: [],
            generation: "",
            retryCount: 0,
        });
        return res.json({ answer: result.generation, sessionId });
    }
    catch (err) {
        console.error("Agent error:", err);
        return res.status(500).json({ error: "Something went wrong" });
    }
});
app.post("/api/ingest", async (req, res) => {
    const secret = req.headers["x-ingest-secret"];
    if (secret !== process.env.INGEST_SECRET) {
        return res.status(401).json({ error: "Unauthorized" });
    }
    const { documents } = req.body;
    if (!Array.isArray(documents) || documents.length === 0) {
        return res.status(400).json({ error: "documents array required" });
    }
    try {
        const splitter = new RecursiveCharacterTextSplitter({
            chunkSize: Number(process.env.INGEST_CHUNK_SIZE ?? 500),
            chunkOverlap: Number(process.env.INGEST_CHUNK_OVERLAP ?? 50),
        });
        const chunks = await splitter.createDocuments(documents.map((d) => d.content));
        const vectors = await embedDocuments(chunks.map((c) => c.pageContent));
        const client = new MilvusClient({
            address: process.env.MILVUS_ADDRESS,
            token: process.env.MILVUS_TOKEN,
        });
        await client.insert({
            collection_name: process.env.MILVUS_COLLECTION ?? "hacktown_docs",
            data: chunks.map((chunk, i) => ({
                content: chunk.pageContent,
                embedding: vectors[i],
                source: chunk.metadata.source ?? "unknown",
                chunk_id: `chunk_${i}_${Date.now()}`,
            })),
        });
        return res.json({ inserted: chunks.length });
    }
    catch (err) {
        console.error("Ingest error:", err);
        return res.status(500).json({ error: "Ingest failed" });
    }
});
// Serve frontend in production
if (process.env.NODE_ENV === "production") {
    app.use(express.static(path.join(__dirname, "../dist")));
    app.get("*", (req, res) => {
        if (!req.path.startsWith("/api")) {
            res.sendFile(path.join(__dirname, "../dist/index.html"));
        }
    });
}
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
// ── Streaming ingest ──────────────────────────────────────────────────────────
app.post("/api/admin/ingest-stream", async (req, res) => {
    const secret = req.headers["x-ingest-secret"];
    if (secret !== process.env.INGEST_SECRET) {
        return res.status(401).json({ error: "Unauthorized" });
    }
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();
    const send = (event, data) => {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };
    const { documents } = req.body;
    if (!Array.isArray(documents) || documents.length === 0) {
        send("error", { message: "No documents provided" });
        res.end();
        return;
    }
    try {
        send("log", { message: `Starting ingestion of ${documents.length} document(s)...`, type: "info" });
        const splitter = new RecursiveCharacterTextSplitter({
            chunkSize: Number(process.env.INGEST_CHUNK_SIZE ?? 500),
            chunkOverlap: Number(process.env.INGEST_CHUNK_OVERLAP ?? 50),
        });
        send("log", { message: "Splitting documents into chunks...", type: "info" });
        send("progress", { step: "splitting", pct: 10 });
        const chunks = await splitter.createDocuments(documents.map((d) => d.content), documents.map((d) => ({ source: d.name })));
        send("log", { message: `Created ${chunks.length} chunks`, type: "success" });
        send("progress", { step: "splitting", pct: 25 });
        send("log", { message: `Generating embeddings for ${chunks.length} chunks...`, type: "info" });
        send("progress", { step: "embedding", pct: 30 });
        const batchSize = Number(process.env.EMBEDDER_BATCH_SIZE ?? 32);
        const allVectors = [];
        for (let i = 0; i < chunks.length; i += batchSize) {
            const batch = chunks.slice(i, i + batchSize);
            const response = await fetch(`${process.env.EMBEDDER_BASE_URL}/embeddings`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${process.env.EMBEDDER_API_KEY}`,
                },
                body: JSON.stringify({
                    model: process.env.EMBEDDER_MODEL ?? "nvidia/nv-embedqa-e5-v5",
                    input: batch.map((c) => c.pageContent),
                    input_type: "passage",
                    encoding_format: "float",
                    truncate: "END",
                }),
            });
            if (!response.ok)
                throw new Error(`Embedder error: ${await response.text()}`);
            const data = await response.json();
            allVectors.push(...data.data.sort((a, b) => a.index - b.index).map((d) => d.embedding));
            const pct = 30 + Math.round(((i + batchSize) / chunks.length) * 40);
            send("progress", { step: "embedding", pct: Math.min(pct, 70) });
            send("log", { message: `Embedded batch ${Math.ceil((i + batchSize) / batchSize)}/${Math.ceil(chunks.length / batchSize)}`, type: "info" });
        }
        send("log", { message: "Connecting to vector database...", type: "info" });
        send("progress", { step: "inserting", pct: 75 });
        const client = new MilvusClient({
            address: process.env.MILVUS_ADDRESS,
            token: process.env.MILVUS_TOKEN,
        });
        await client.insert({
            collection_name: process.env.MILVUS_COLLECTION ?? "hacktown_docs",
            data: chunks.map((chunk, i) => ({
                content: chunk.pageContent,
                embedding: allVectors[i],
                source: chunk.metadata.source ?? "unknown",
                chunk_id: `chunk_${i}_${Date.now()}`,
            })),
        });
        send("progress", { step: "done", pct: 100 });
        send("log", { message: `Successfully inserted ${chunks.length} chunks into the database`, type: "success" });
        send("done", { inserted: chunks.length });
    }
    catch (err) {
        send("log", { message: `Error: ${err.message}`, type: "error" });
        send("error", { message: err.message ?? String(err) });
    }
    finally {
        res.end();
    }
});
// ── Query documents from Milvus ───────────────────────────────────────────────
app.get("/api/admin/docs", async (req, res) => {
    const secret = req.headers["x-ingest-secret"];
    if (secret !== process.env.INGEST_SECRET) {
        return res.status(401).json({ error: "Unauthorized" });
    }
    const limit = Math.min(Number(req.query.limit ?? 20), 200);
    const offset = Number(req.query.offset ?? 0);
    try {
        const client = new MilvusClient({
            address: process.env.MILVUS_ADDRESS,
            token: process.env.MILVUS_TOKEN,
        });
        const result = await client.query({
            collection_name: process.env.MILVUS_COLLECTION ?? "hacktown_docs",
            output_fields: ["chunk_id", "source", "content"],
            limit,
            offset,
        });
        const stats = await client.getCollectionStatistics({
            collection_name: process.env.MILVUS_COLLECTION ?? "hacktown_docs",
        });
        const total = Number(stats.stats.find((s) => s.key === "row_count")?.value ?? 0);
        return res.json({ docs: result.data, total, limit, offset });
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
    }
});
// ── Test retrieval ────────────────────────────────────────────────────────────
app.post("/api/admin/test-retrieval", async (req, res) => {
    const secret = req.headers["x-ingest-secret"];
    if (secret !== process.env.INGEST_SECRET) {
        return res.status(401).json({ error: "Unauthorized" });
    }
    const { query, topK } = req.body;
    if (!query)
        return res.status(400).json({ error: "query is required" });
    try {
        const embedRes = await fetch(`${process.env.EMBEDDER_BASE_URL}/embeddings`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${process.env.EMBEDDER_API_KEY}`,
            },
            body: JSON.stringify({
                model: process.env.EMBEDDER_MODEL,
                input: [query],
                input_type: "query",
                encoding_format: "float",
                truncate: "END",
            }),
        });
        if (!embedRes.ok)
            throw new Error(`Embedder: ${await embedRes.text()}`);
        const embedData = await embedRes.json();
        const vector = embedData.data[0].embedding;
        const client = new MilvusClient({
            address: process.env.MILVUS_ADDRESS,
            token: process.env.MILVUS_TOKEN,
        });
        const results = await client.search({
            collection_name: process.env.MILVUS_COLLECTION ?? "hacktown_docs",
            vector,
            output_fields: ["chunk_id", "source", "content"],
            limit: topK ?? 5,
            metric_type: process.env.MILVUS_METRIC_TYPE ?? "COSINE",
        });
        return res.json({
            results: results.results.map((r) => ({
                chunk_id: r.chunk_id,
                source: r.source,
                content: r.content,
                score: r.score,
            })),
            model: process.env.EMBEDDER_MODEL,
            collection: process.env.MILVUS_COLLECTION,
        });
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
    }
});
// ── Delete by source ──────────────────────────────────────────────────────────
app.delete("/api/admin/docs", async (req, res) => {
    const secret = req.headers["x-ingest-secret"];
    if (secret !== process.env.INGEST_SECRET) {
        return res.status(401).json({ error: "Unauthorized" });
    }
    const { source } = req.body;
    if (!source)
        return res.status(400).json({ error: "source is required" });
    try {
        const client = new MilvusClient({
            address: process.env.MILVUS_ADDRESS,
            token: process.env.MILVUS_TOKEN,
        });
        await client.deleteEntities({
            collection_name: process.env.MILVUS_COLLECTION ?? "hacktown_docs",
            filter: `source == "${source}"`,
        });
        return res.json({ deleted: true, source });
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
    }
});
// ── Save reaction ─────────────────────────────────────────────────────────────
app.post("/api/feedback", async (req, res) => {
    const { messageId, sessionId, reaction, query, answer } = req.body;
    if (!messageId || !sessionId || !reaction) {
        return res.status(400).json({ error: "messageId, sessionId and reaction required" });
    }
    if (!["up", "down"].includes(reaction)) {
        return res.status(400).json({ error: "reaction must be up or down" });
    }
    try {
        const { saveFeedback } = await import("../netlify/functions/lib/memory.js");
        await saveFeedback({ messageId, sessionId, reaction, query, answer, createdAt: new Date().toISOString() });
        return res.json({ saved: true });
    }
    catch (err) {
        console.error("Feedback error:", err);
        return res.status(500).json({ error: err.message });
    }
});
// ── Get all feedback (admin) ──────────────────────────────────────────────────
app.get("/api/admin/feedback", async (req, res) => {
    const secret = req.headers["x-ingest-secret"];
    if (secret !== process.env.INGEST_SECRET) {
        return res.status(401).json({ error: "Unauthorized" });
    }
    try {
        const { getFeedback } = await import("../netlify/functions/lib/memory.js");
        const feedback = await getFeedback();
        return res.json({ feedback });
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
    }
});
// ── Get persona ───────────────────────────────────────────────────────────────
app.get("/api/persona", async (_req, res) => {
    try {
        const { getPersona } = await import("../netlify/functions/lib/memory.js");
        const persona = await getPersona();
        return res.json(persona);
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
    }
});
// ── Save persona (admin only) ─────────────────────────────────────────────────
app.post("/api/admin/persona", async (req, res) => {
    const secret = req.headers["x-ingest-secret"];
    if (secret !== process.env.INGEST_SECRET) {
        return res.status(401).json({ error: "Unauthorized" });
    }
    try {
        const { savePersona } = await import("../netlify/functions/lib/memory.js");
        await savePersona(req.body);
        return res.json({ saved: true });
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
    }
});
// ── Analytics ─────────────────────────────────────────────────────────────────
app.get("/api/admin/analytics", async (req, res) => {
    const secret = req.headers["x-ingest-secret"];
    if (secret !== process.env.INGEST_SECRET)
        return res.status(401).json({ error: "Unauthorized" });
    try {
        const { getAnalytics } = await import("../netlify/functions/lib/memory.js");
        const data = await getAnalytics();
        return res.json(data);
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
    }
});
// ── Crawl sources CRUD ────────────────────────────────────────────────────────
app.get("/api/admin/sources", async (req, res) => {
    const secret = req.headers["x-ingest-secret"];
    if (secret !== process.env.INGEST_SECRET)
        return res.status(401).json({ error: "Unauthorized" });
    try {
        const { getCrawlSources } = await import("../netlify/functions/lib/memory.js");
        return res.json({ sources: await getCrawlSources() });
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
    }
});
app.delete("/api/admin/sources/:id", async (req, res) => {
    const secret = req.headers["x-ingest-secret"];
    if (secret !== process.env.INGEST_SECRET)
        return res.status(401).json({ error: "Unauthorized" });
    try {
        const { deleteCrawlSource } = await import("../netlify/functions/lib/memory.js");
        await deleteCrawlSource(req.params.id);
        return res.json({ deleted: true });
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
    }
});
// ── URL scraper ───────────────────────────────────────────────────────────────
app.post("/api/admin/scrape", async (req, res) => {
    const secret = req.headers["x-ingest-secret"];
    if (secret !== process.env.INGEST_SECRET)
        return res.status(401).json({ error: "Unauthorized" });
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();
    const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    const { url, maxPages = 10, maxDepth = 2, label } = req.body;
    if (!url) {
        send("error", { message: "url is required" });
        res.end();
        return;
    }
    try {
        const { load } = await import("cheerio");
        const { saveCrawlSource, updateCrawlSource } = await import("../netlify/functions/lib/memory.js");
        const sourceId = `url_${Date.now()}`;
        const visited = new Set();
        const toVisit = [{ url, depth: 0 }];
        const pages = [];
        const base = new URL(url);
        send("log", { message: `Starting crawl of ${url}`, type: "info" });
        send("progress", { pct: 5 });
        while (toVisit.length > 0 && pages.length < maxPages) {
            const current = toVisit.shift();
            if (visited.has(current.url))
                continue;
            visited.add(current.url);
            try {
                send("log", { message: `Crawling: ${current.url}`, type: "info" });
                const response = await fetch(current.url, { headers: { "User-Agent": "HacktownBot/1.0" }, signal: AbortSignal.timeout(8000) });
                if (!response.ok)
                    continue;
                const html = await response.text();
                const $ = load(html);
                $("script, style, nav, footer, header, aside, .cookie-banner, #cookie-banner").remove();
                const text = $("main, article, .content, .post, body").first().text().replace(/\s+/g, " ").trim();
                if (text.length > 100) {
                    pages.push({ url: current.url, content: `Source: ${current.url}\n\n${text}` });
                    send("log", { message: `Extracted ${text.length} chars from ${current.url}`, type: "success" });
                }
                if (current.depth < maxDepth) {
                    $("a[href]").each((_, el) => {
                        try {
                            const href = $(el).attr("href");
                            const abs = new URL(href, current.url).toString();
                            if (abs.startsWith(base.origin) && !visited.has(abs) && !abs.includes("#")) {
                                toVisit.push({ url: abs, depth: current.depth + 1 });
                            }
                        }
                        catch { }
                    });
                }
                send("progress", { pct: Math.min(50, Math.round((pages.length / maxPages) * 50) + 5) });
            }
            catch (err) {
                send("log", { message: `Failed ${current.url}: ${err.message}`, type: "error" });
            }
        }
        send("log", { message: `Scraped ${pages.length} pages, now ingesting...`, type: "info" });
        send("progress", { pct: 55 });
        const { RecursiveCharacterTextSplitter } = await import("@langchain/textsplitters");
        const splitter = new RecursiveCharacterTextSplitter({
            chunkSize: Number(process.env.INGEST_CHUNK_SIZE ?? 500),
            chunkOverlap: Number(process.env.INGEST_CHUNK_OVERLAP ?? 50),
        });
        const chunks = await splitter.createDocuments(pages.map(p => p.content), pages.map(p => ({ source: new URL(p.url).hostname })));
        send("log", { message: `Created ${chunks.length} chunks`, type: "info" });
        send("progress", { pct: 65 });
        const embedRes = await fetch(`${process.env.EMBEDDER_BASE_URL}/embeddings`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "Authorization": `Bearer ${process.env.EMBEDDER_API_KEY}` },
            body: JSON.stringify({ model: process.env.EMBEDDER_MODEL, input: chunks.map(c => c.pageContent), input_type: "passage", encoding_format: "float", truncate: "END" }),
        });
        const embedData = await embedRes.json();
        const vectors = embedData.data.sort((a, b) => a.index - b.index).map(d => d.embedding);
        send("progress", { pct: 85 });
        const { MilvusClient } = await import("@zilliz/milvus2-sdk-node");
        const client = new MilvusClient({ address: process.env.MILVUS_ADDRESS, token: process.env.MILVUS_TOKEN });
        await client.insert({ collection_name: process.env.MILVUS_COLLECTION ?? "hacktown_docs", data: chunks.map((chunk, i) => ({ content: chunk.pageContent, embedding: vectors[i], source: chunk.metadata.source ?? new URL(url).hostname, chunk_id: `chunk_${i}_${Date.now()}` })) });
        const crawlSource = {
            id: sourceId, type: "url", url, label: label || base.hostname,
            lastCrawled: new Date().toISOString(), chunkCount: chunks.length,
        };
        await saveCrawlSource(crawlSource);
        send("progress", { pct: 100 });
        send("log", { message: `Done — ${chunks.length} chunks from ${pages.length} pages`, type: "success" });
        send("done", { inserted: chunks.length, pages: pages.length, sourceId });
    }
    catch (err) {
        send("error", { message: err.message ?? String(err) });
    }
    finally {
        res.end();
    }
});
// ── PDF ingest ────────────────────────────────────────────────────────────────
import multer from "multer";
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });
app.post("/api/admin/ingest-pdf", upload.array("files"), async (req, res) => {
    const secret = req.headers["x-ingest-secret"];
    if (secret !== process.env.INGEST_SECRET)
        return res.status(401).json({ error: "Unauthorized" });
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.flushHeaders();
    const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    try {
        const files = req.files;
        if (!files?.length) {
            send("error", { message: "No files uploaded" });
            res.end();
            return;
        }
        const pdfParse = await import("pdf-parse").then((m) => m.default || m);
        const documents = [];
        for (const file of files) {
            send("log", { message: `Parsing ${file.originalname}...`, type: "info" });
            const data = await pdfParse(file.buffer);
            documents.push({ content: data.text, name: file.originalname });
            send("log", { message: `Extracted ${data.text.length} chars from ${file.originalname}`, type: "success" });
        }
        send("progress", { pct: 20 });
        const { RecursiveCharacterTextSplitter } = await import("@langchain/textsplitters");
        const splitter = new RecursiveCharacterTextSplitter({ chunkSize: Number(process.env.INGEST_CHUNK_SIZE ?? 500), chunkOverlap: Number(process.env.INGEST_CHUNK_OVERLAP ?? 50) });
        const chunks = await splitter.createDocuments(documents.map(d => d.content), documents.map(d => ({ source: d.name })));
        send("log", { message: `Created ${chunks.length} chunks`, type: "info" });
        send("progress", { pct: 40 });
        const embedRes = await fetch(`${process.env.EMBEDDER_BASE_URL}/embeddings`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "Authorization": `Bearer ${process.env.EMBEDDER_API_KEY}` },
            body: JSON.stringify({ model: process.env.EMBEDDER_MODEL, input: chunks.map(c => c.pageContent), input_type: "passage", encoding_format: "float", truncate: "END" }),
        });
        const embedData = await embedRes.json();
        const vectors = embedData.data.sort((a, b) => a.index - b.index).map(d => d.embedding);
        send("progress", { pct: 75 });
        const { MilvusClient } = await import("@zilliz/milvus2-sdk-node");
        const client = new MilvusClient({ address: process.env.MILVUS_ADDRESS, token: process.env.MILVUS_TOKEN });
        await client.insert({ collection_name: process.env.MILVUS_COLLECTION ?? "hacktown_docs", data: chunks.map((chunk, i) => ({ content: chunk.pageContent, embedding: vectors[i], source: chunk.metadata.source ?? "pdf", chunk_id: `chunk_${i}_${Date.now()}` })) });
        send("progress", { pct: 100 });
        send("log", { message: `Done — ${chunks.length} chunks inserted`, type: "success" });
        send("done", { inserted: chunks.length });
    }
    catch (err) {
        send("error", { message: err.message ?? String(err) });
    }
    finally {
        res.end();
    }
});
// ── Notion sync ───────────────────────────────────────────────────────────────
app.post("/api/admin/notion-sync", async (req, res) => {
    const secret = req.headers["x-ingest-secret"];
    if (secret !== process.env.INGEST_SECRET)
        return res.status(401).json({ error: "Unauthorized" });
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.flushHeaders();
    const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    const { token, pageId, label } = req.body;
    if (!token || !pageId) {
        send("error", { message: "token and pageId are required" });
        res.end();
        return;
    }
    try {
        const { Client } = await import("@notionhq/client");
        const notion = new Client({ auth: token });
        send("log", { message: "Connecting to Notion...", type: "info" });
        const page = await notion.pages.retrieve({ page_id: pageId });
        send("log", { message: `Found page: ${page.properties?.title?.title?.[0]?.plain_text ?? pageId}`, type: "success" });
        send("progress", { pct: 20 });
        const blocks = await notion.blocks.children.list({ block_id: pageId, page_size: 100 });
        const texts = [];
        const extractText = (block) => {
            const type = block.type;
            const content = block[type];
            if (content?.rich_text)
                return content.rich_text.map((t) => t.plain_text).join("");
            if (content?.title)
                return content.title.map((t) => t.plain_text).join("");
            return "";
        };
        for (const block of blocks.results) {
            const t = extractText(block);
            if (t)
                texts.push(t);
        }
        const fullText = texts.join("\n");
        send("log", { message: `Extracted ${fullText.length} chars from Notion page`, type: "success" });
        send("progress", { pct: 40 });
        const { RecursiveCharacterTextSplitter } = await import("@langchain/textsplitters");
        const splitter = new RecursiveCharacterTextSplitter({ chunkSize: Number(process.env.INGEST_CHUNK_SIZE ?? 500), chunkOverlap: Number(process.env.INGEST_CHUNK_OVERLAP ?? 50) });
        const chunks = await splitter.createDocuments([fullText], [{ source: `notion:${pageId}` }]);
        send("log", { message: `Created ${chunks.length} chunks`, type: "info" });
        send("progress", { pct: 55 });
        const embedRes = await fetch(`${process.env.EMBEDDER_BASE_URL}/embeddings`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "Authorization": `Bearer ${process.env.EMBEDDER_API_KEY}` },
            body: JSON.stringify({ model: process.env.EMBEDDER_MODEL, input: chunks.map(c => c.pageContent), input_type: "passage", encoding_format: "float", truncate: "END" }),
        });
        const embedData = await embedRes.json();
        const vectors = embedData.data.sort((a, b) => a.index - b.index).map(d => d.embedding);
        send("progress", { pct: 80 });
        const { MilvusClient } = await import("@zilliz/milvus2-sdk-node");
        const client = new MilvusClient({ address: process.env.MILVUS_ADDRESS, token: process.env.MILVUS_TOKEN });
        await client.insert({ collection_name: process.env.MILVUS_COLLECTION ?? "hacktown_docs", data: chunks.map((chunk, i) => ({ content: chunk.pageContent, embedding: vectors[i], source: `notion:${pageId}`, chunk_id: `chunk_${i}_${Date.now()}` })) });
        const { saveCrawlSource } = await import("../netlify/functions/lib/memory.js");
        await saveCrawlSource({ id: `notion_${pageId}`, type: "notion", notionPageId: pageId, label: label || `Notion: ${pageId}`, lastCrawled: new Date().toISOString(), chunkCount: chunks.length });
        send("progress", { pct: 100 });
        send("log", { message: `Done — ${chunks.length} chunks from Notion page`, type: "success" });
        send("done", { inserted: chunks.length });
    }
    catch (err) {
        send("error", { message: err.message ?? String(err) });
    }
    finally {
        res.end();
    }
});
// ── Manual re-crawl ───────────────────────────────────────────────────────────
app.post("/api/admin/recrawl/:id", async (req, res) => {
    const secret = req.headers["x-ingest-secret"];
    if (secret !== process.env.INGEST_SECRET)
        return res.status(401).json({ error: "Unauthorized" });
    try {
        const { getCrawlSources } = await import("../netlify/functions/lib/memory.js");
        const sources = await getCrawlSources();
        const source = sources.find(s => s.id === req.params.id);
        if (!source)
            return res.status(404).json({ error: "Source not found" });
        return res.json({ source, message: "Re-crawl triggered — use the scrape/notion-sync endpoints with the same parameters" });
    }
    catch (err) {
        return res.status(500).json({ error: err.message });
    }
});
// ── Streaming agent ───────────────────────────────────────────────────────────
app.post("/api/agent-stream", async (req, res) => {
    const ip = req.headers["x-forwarded-for"] ?? req.socket.remoteAddress ?? "unknown";
    const { validateRequest, sanitizeQuery } = await import("../netlify/functions/lib/security.js");
    const security = validateRequest(req.body?.query, ip);
    if (!security.valid)
        return res.status(security.statusCode).json({ error: security.reason });
    const query = sanitizeQuery(req.body.query);
    const sessionId = typeof req.body.sessionId === "string" ? req.body.sessionId : crypto.randomUUID();
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();
    const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    try {
        const { retrieve } = await import("../netlify/functions/lib/retriever.js");
        const { loadHistory, saveHistory, getPersona } = await import("../netlify/functions/lib/memory.js");
        const { ChatOpenAI } = await import("@langchain/openai");
        const { logQuery } = await import("../netlify/functions/lib/memory.js");
        const [chatHistory, documents, persona] = await Promise.all([
            loadHistory(sessionId),
            retrieve(query).catch(() => []),
            getPersona(),
        ]);
        await logQuery({ query, sessionId, docsFound: documents.length, timestamp: new Date().toISOString() });
        send("status", { step: "retrieved", docs: documents.length });
        const llm = new ChatOpenAI({
            modelName: process.env.LLM_MODEL ?? "gpt-4o",
            temperature: Number(process.env.LLM_TEMPERATURE ?? 0.3),
            maxTokens: Number(process.env.LLM_MAX_TOKENS ?? 2048),
            streaming: true,
            configuration: { apiKey: process.env.LLM_API_KEY, baseURL: process.env.LLM_BASE_URL },
        });
        const contextBlock = documents.length > 0
            ? `\n\nContext:\n${documents.map((d) => d.pageContent).join("\n\n")}`
            : "";
        const messages = [
            { role: "system", content: `${persona.systemPrompt}${contextBlock}` },
            ...chatHistory.map((m) => ({ role: m.role === "human" ? "user" : "assistant", content: m.content })),
            { role: "user", content: query },
        ];
        let fullResponse = "";
        const stream = await llm.stream(messages);
        for await (const chunk of stream) {
            const token = chunk.content.toString();
            if (token) {
                fullResponse += token;
                send("token", { token });
            }
        }
        await saveHistory(sessionId, [
            ...chatHistory,
            { role: "human", content: query },
            { role: "ai", content: fullResponse },
        ]);
        send("done", { sessionId, answer: fullResponse });
    }
    catch (err) {
        console.error("Stream error:", err);
        send("error", { message: err.message ?? String(err) });
    }
    finally {
        res.end();
    }
});

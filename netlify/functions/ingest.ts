import { Handler } from "@netlify/functions";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { MilvusClient } from "@zilliz/milvus2-sdk-node";

async function embedDocuments(texts: string[]): Promise<number[][]> {
  const response = await fetch(
    `${process.env.EMBEDDER_BASE_URL}/embeddings`,
    {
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
    }
  );

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Embedder error: ${err}`);
  }

  const data = await response.json() as { data: { embedding: number[]; index: number }[] };
  return data.data
    .sort((a, b) => a.index - b.index)
    .map((d) => d.embedding);
}

export const handler: Handler = async (event) => {
  if (event.httpMethod === "GET") {
    return { statusCode: 200, body: JSON.stringify({ status: "ok" }) };
  }

  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method not allowed" };
  }

  const secret = event.headers["x-ingest-secret"];
  if (secret !== process.env.INGEST_SECRET) {
    return { statusCode: 401, body: "Unauthorized" };
  }

  let body: { documents?: { content: string }[] };
  try {
    body = JSON.parse(event.body ?? "{}");
  } catch {
    return { statusCode: 400, body: "Invalid JSON" };
  }

  if (!Array.isArray(body.documents) || body.documents.length === 0) {
    return { statusCode: 400, body: JSON.stringify({ error: "documents array required" }) };
  }

  try {
    const splitter = new RecursiveCharacterTextSplitter({
      chunkSize: Number(process.env.INGEST_CHUNK_SIZE ?? 500),
      chunkOverlap: Number(process.env.INGEST_CHUNK_OVERLAP ?? 50),
    });

    const chunks = await splitter.createDocuments(
      body.documents.map((d) => d.content)
    );

    const texts = chunks.map((c) => c.pageContent);
    const vectors = await embedDocuments(texts);

    const client = new MilvusClient({
      address: process.env.MILVUS_ADDRESS!,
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

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inserted: chunks.length }),
    };
  } catch (err) {
    console.error("Ingest error:", err);
    return { statusCode: 500, body: JSON.stringify({ error: "Ingest failed" }) };
  }
};

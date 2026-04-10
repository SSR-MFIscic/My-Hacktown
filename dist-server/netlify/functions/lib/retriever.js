import { MilvusClient } from "@zilliz/milvus2-sdk-node";
let milvusClient = null;
function getMilvusClient() {
    if (!milvusClient) {
        milvusClient = new MilvusClient({
            address: process.env.MILVUS_ADDRESS,
            token: process.env.MILVUS_TOKEN,
        });
    }
    return milvusClient;
}
async function embedQuery(text) {
    const response = await fetch(`${process.env.EMBEDDER_BASE_URL}/embeddings`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${process.env.EMBEDDER_API_KEY}`,
        },
        body: JSON.stringify({
            model: process.env.EMBEDDER_MODEL ?? "nvidia/nv-embedqa-e5-v5",
            input: [text],
            input_type: "query",
            encoding_format: "float",
            truncate: "END",
        }),
    });
    if (!response.ok) {
        const err = await response.text();
        throw new Error(`Embedder error: ${err}`);
    }
    const data = await response.json();
    return data.data[0].embedding;
}
export async function retrieve(query) {
    try {
        const queryEmbedding = await embedQuery(query);
        const client = getMilvusClient();
        const results = await client.search({
            collection_name: process.env.MILVUS_COLLECTION ?? "hacktown_docs",
            vector: queryEmbedding,
            output_fields: ["content", "source", "chunk_id"],
            limit: Number(process.env.MILVUS_TOP_K ?? 5),
        });
        return results.results.map((r) => ({
            pageContent: r.content,
            metadata: { source: r.source, chunkId: r.chunk_id, score: r.score },
        }));
    }
    catch (err) {
        console.error("Retrieval failed:", err);
        return [];
    }
}

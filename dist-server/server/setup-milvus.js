import { MilvusClient, DataType } from "@zilliz/milvus2-sdk-node";
import dotenv from "dotenv";
dotenv.config();
async function setup() {
    const client = new MilvusClient({
        address: process.env.MILVUS_ADDRESS,
        token: process.env.MILVUS_TOKEN,
    });
    const collectionName = process.env.MILVUS_COLLECTION ?? "hacktown_docs";
    const dimensions = Number(process.env.EMBEDDER_DIMENSIONS ?? 1024);
    // Check if collection exists
    const exists = await client.hasCollection({ collection_name: collectionName });
    if (exists.value) {
        console.log(`Collection '${collectionName}' already exists`);
        return;
    }
    // Create collection
    await client.createCollection({
        collection_name: collectionName,
        schema: [
            {
                name: "id",
                data_type: DataType.Int64,
                is_primary_key: true,
                autoID: true,
            },
            {
                name: "content",
                data_type: DataType.VarChar,
                max_length: 65535,
            },
            {
                name: "source",
                data_type: DataType.VarChar,
                max_length: 512,
            },
            {
                name: "chunk_id",
                data_type: DataType.VarChar,
                max_length: 256,
            },
            {
                name: "embedding",
                data_type: DataType.FloatVector,
                dim: dimensions,
            },
        ],
        index_params: [
            {
                field_name: "embedding",
                index_type: "AUTOINDEX",
                metric_type: process.env.MILVUS_METRIC_TYPE ?? "COSINE",
            },
        ],
    });
    console.log(`Collection '${collectionName}' created successfully`);
    await client.closeConnection();
}
setup().catch(console.error);

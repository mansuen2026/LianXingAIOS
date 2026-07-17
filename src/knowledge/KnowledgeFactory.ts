import { DatabaseProvider } from "../database/DatabaseProvider";
import type { EmbeddingProvider } from "./EmbeddingProvider";
import { KnowledgeEngine } from "./KnowledgeEngine";

export class KnowledgeFactory {
  static async create(embeddings?: EmbeddingProvider): Promise<KnowledgeEngine> {
    const database = await DatabaseProvider.getInstance().getDatabase();
    return new KnowledgeEngine(database, embeddings);
  }
}

export interface EmbeddingProvider {
  readonly name: string;
  health(): Promise<boolean>;
  embed(texts: readonly string[]): Promise<readonly (readonly number[])[]>;
}

export class UnavailableEmbeddingProvider implements EmbeddingProvider {
  readonly name = "unavailable";
  async health(): Promise<boolean> { return false; }
  async embed(): Promise<never> {
    throw new Error("No embedding provider is configured.");
  }
}

/**
 * Embedding contract, mirroring LlmProvider (M13): feature code depends on this
 * interface, never on a vendor SDK, so the provider swaps via one env var.
 */
export interface EmbeddingProvider {
  readonly name: string;
  readonly model: string;
  /** Dimension this model produces. MUST match the vector(N) column. */
  readonly dimensions: number;

  /** Embed a single query string. */
  embedQuery(text: string): Promise<number[]>;

  /**
   * Embed a batch of documents. Batching matters at ingest: one round trip for
   * many chunks instead of one per chunk.
   */
  embedDocuments(texts: string[]): Promise<number[][]>;
}
